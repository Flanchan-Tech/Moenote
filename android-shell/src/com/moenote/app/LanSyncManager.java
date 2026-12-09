package com.moenote.app;

import android.content.Context;
import android.net.wifi.WifiManager;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Phone-to-phone LAN sync. One phone hosts a tiny line-delimited JSON socket
 * server, the other phone joins with the host IP and a 6 digit code. No
 * external server, no cloud.
 */
public class LanSyncManager {
    public interface Listener {
        void onEvent(String eventJson);
    }

    private static final String TAG = "MoenoteLan";
    private static final int PORT = 47821;
    private static final int DISCOVERY_PORT = 47822;

    private final Context context;
    private final Listener listener;
    private final CopyOnWriteArrayList<Client> clients = new CopyOnWriteArrayList<>();
    private final Random random = new Random();

    private volatile ServerSocket serverSocket;
    private volatile Socket guestSocket;
    private volatile Client guestClient;
    private volatile Thread acceptThread;
    private volatile Thread guestThread;
    private volatile boolean hosting;
    private volatile boolean joining;
    private volatile boolean guestConnected;
    private volatile String roomCode = "";
    private volatile String hostAddress = "";
    private volatile String deviceName = "萌记 Android";
    private volatile String hostPayload = "{}";
    private volatile DatagramSocket discoveryBroadcastSocket;
    private volatile DatagramSocket discoveryListenSocket;
    private volatile Thread discoveryBroadcastThread;
    private volatile Thread discoveryListenThread;
    private volatile boolean discovering;
    private WifiManager.MulticastLock multicastLock;
    private final Map<String, Long> discoveredSeen = new HashMap<>();
    private final Map<String, JSONObject> discoveredRooms = new HashMap<>();

    public LanSyncManager(Context context, Listener listener) {
        this.context = context.getApplicationContext();
        this.listener = listener;
    }

    public String getLocalIp() {
        try {
            WifiManager wifi = (WifiManager) context.getSystemService(Context.WIFI_SERVICE);
            if (wifi != null) {
                int address = wifi.getConnectionInfo().getIpAddress();
                if (address != 0) {
                    return String.format(
                        Locale.US,
                        "%d.%d.%d.%d",
                        address & 0xff,
                        (address >> 8) & 0xff,
                        (address >> 16) & 0xff,
                        (address >> 24) & 0xff
                    );
                }
            }
        } catch (Exception error) {
            Log.w(TAG, "wifi ip lookup failed", error);
        }

        try {
            Enumeration<NetworkInterface> interfaces = NetworkInterface.getNetworkInterfaces();
            while (interfaces != null && interfaces.hasMoreElements()) {
                NetworkInterface network = interfaces.nextElement();
                if (!network.isUp() || network.isLoopback()) continue;
                for (InetAddress address : Collections.list(network.getInetAddresses())) {
                    if (address instanceof Inet4Address && address.isSiteLocalAddress()) {
                        return address.getHostAddress();
                    }
                }
            }
        } catch (Exception error) {
            Log.w(TAG, "network ip lookup failed", error);
        }
        return "";
    }

    public void startHost(String name, String payload) {
        stopInternal(false);
        deviceName = cleanName(name);
        hostPayload = cleanPayload(payload);
        String ip = getLocalIp();
        if (ip.isEmpty()) {
            emitError("请先连接同一个 Wi-Fi");
            return;
        }
        roomCode = String.valueOf(100000 + random.nextInt(900000));
        hostAddress = ip;
        try {
            ServerSocket socket = new ServerSocket();
            socket.setReuseAddress(true);
            socket.bind(new InetSocketAddress(PORT));
            serverSocket = socket;
        } catch (IOException error) {
            Log.e(TAG, "cannot start host", error);
            emitError("端口被占用，请退出后重试");
            return;
        }
        hosting = true;
        acceptThread = new Thread(this::acceptLoop, "MoenoteLanAccept");
        acceptThread.start();
        startBroadcast();

        JSONObject event = event("hosting");
        try {
            event.put("code", roomCode);
            event.put("ip", ip);
            event.put("port", PORT);
            event.put("peers", new JSONArray());
        } catch (Exception ignored) {
        }
        emit(event);
    }

    public void joinRoom(String host, String code, String name, String payload) {
        stopInternal(false);
        String target = host == null ? "" : host.trim();
        String targetCode = code == null ? "" : code.trim();
        if (target.isEmpty()) {
            emitError("请输入对方的 IP 地址");
            return;
        }
        if (!targetCode.matches("\\d{6}")) {
            emitError("请输入 6 位配对码");
            return;
        }
        deviceName = cleanName(name);
        hostAddress = target;
        roomCode = targetCode;
        joining = true;

        guestThread = new Thread(() -> {
            Socket socket = null;
            try {
                socket = new Socket();
                socket.connect(new InetSocketAddress(target, PORT), 6000);
                socket.setTcpNoDelay(true);
                socket.setSoTimeout(12000);
                guestSocket = socket;
                Client client = new Client(socket);
                guestClient = client;

                JSONObject join = event("join");
                join.put("code", targetCode);
                JSONObject device = new JSONObject();
                device.put("id", "android-" + Integer.toHexString(deviceName.hashCode()));
                device.put("name", deviceName);
                join.put("device", device);
                join.put("payload", payloadObject(payload));
                client.send(join);

                String line;
                while ((line = client.reader.readLine()) != null) {
                    JSONObject message = new JSONObject(line);
                    String type = message.optString("type", "");
                    if ("welcome".equals(type)) {
                        socket.setSoTimeout(0);
                        joining = false;
                        guestConnected = true;
                        JSONObject joined = event("joined");
                        joined.put("code", message.optString("code", targetCode));
                        joined.put("host", target);
                        joined.put("peers", message.optJSONArray("peers") == null ? new JSONArray() : message.optJSONArray("peers"));
                        joined.put("payload", message.optJSONObject("payload") == null ? new JSONObject() : message.optJSONObject("payload"));
                        emit(joined);
                    } else if ("push".equals(type)) {
                        JSONObject payloadEvent = event("payload");
                        payloadEvent.put("from", message.optString("from", "对方手机"));
                        payloadEvent.put("payload", message.optJSONObject("payload") == null ? new JSONObject() : message.optJSONObject("payload"));
                        emit(payloadEvent);
                    } else if ("peers".equals(type)) {
                        JSONObject peers = event("peers");
                        peers.put("peers", message.optJSONArray("peers") == null ? new JSONArray() : message.optJSONArray("peers"));
                        emit(peers);
                    } else if ("error".equals(type)) {
                        emitError(message.optString("message", "无法加入房间"));
                        break;
                    }
                }
                if (guestConnected) {
                    emitError("主机已断开连接");
                }
            } catch (Exception error) {
                Log.e(TAG, "guest join failed", error);
                if (guestConnected) {
                    emitError("网络连接已断开");
                } else {
                    emitError("连接失败，请确认 IP、配对码和 Wi-Fi");
                }
            } finally {
                joining = false;
                guestConnected = false;
                if (guestClient != null) guestClient.close();
                guestClient = null;
                closeQuietly(socket);
                guestSocket = null;
            }
        }, "MoenoteLanGuest");
        guestThread.start();
    }

    public void push(String payload) {
        String safe = cleanPayload(payload);
        if (hosting) {
            JSONObject message = event("push");
            try {
                message.put("from", deviceName);
                message.put("payload", payloadObject(safe));
            } catch (Exception ignored) {
            }
            for (Client client : clients) {
                client.send(message);
            }
            return;
        }
        Client client = guestClient;
        if (client != null && guestConnected) {
            JSONObject message = event("push");
            try {
                message.put("from", deviceName);
                message.put("payload", payloadObject(safe));
            } catch (Exception ignored) {
            }
            client.send(message);
        }
    }

    public void startDiscovery() {
        if (discovering) return;
        try {
            WifiManager wifi = (WifiManager) context.getSystemService(Context.WIFI_SERVICE);
            if (wifi != null && multicastLock == null) {
                multicastLock = wifi.createMulticastLock("MoenoteDiscovery");
                multicastLock.setReferenceCounted(false);
                multicastLock.acquire();
            }
        } catch (Exception error) {
            Log.w(TAG, "multicast lock failed", error);
        }
        discovering = true;
        discoveryListenThread = new Thread(() -> {
            DatagramSocket socket = null;
            try {
                socket = new DatagramSocket(null);
                socket.setReuseAddress(true);
                socket.bind(new InetSocketAddress(DISCOVERY_PORT));
                socket.setSoTimeout(2000);
                discoveryListenSocket = socket;
                byte[] buffer = new byte[4096];
                while (discovering) {
                    try {
                        DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
                        socket.receive(packet);
                        handleDiscoveredPacket(packet);
                    } catch (SocketTimeoutException ignored) {
                        emitRooms();
                    }
                }
            } catch (Exception error) {
                if (discovering) Log.w(TAG, "discovery listen failed", error);
            } finally {
                closeQuietly(socket);
                discoveryListenSocket = null;
                emitRooms();
            }
        }, "MoenoteLanDiscovery");
        discoveryListenThread.start();
    }

    public void stopDiscovery() {
        discovering = false;
        closeQuietly(discoveryListenSocket);
        discoveryListenSocket = null;
        if (multicastLock != null) {
            try {
                multicastLock.release();
            } catch (Exception ignored) {
            }
            multicastLock = null;
        }
        synchronized (discoveredRooms) {
            discoveredRooms.clear();
            discoveredSeen.clear();
        }
        JSONObject event = event("discovered");
        try {
            event.put("rooms", new JSONArray());
        } catch (Exception ignored) {
        }
        emit(event);
    }

    private void handleDiscoveredPacket(DatagramPacket packet) {
        try {
            String text = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8);
            JSONObject message = new JSONObject(text);
            if (!"moenote".equals(message.optString("app")) || !"room".equals(message.optString("kind"))) return;
            String ip = message.optString("ip", "").trim();
            String code = message.optString("code", "").trim();
            if (ip.isEmpty() || !code.matches("\\d{6}")) return;
            String key = ip + ":" + code;
            JSONObject room = new JSONObject();
            room.put("name", message.optString("name", "萌记手机"));
            room.put("ip", ip);
            room.put("code", code);
            room.put("port", message.optInt("port", PORT));
            synchronized (discoveredRooms) {
                discoveredRooms.put(key, room);
                discoveredSeen.put(key, System.currentTimeMillis());
            }
            emitRooms();
        } catch (Exception error) {
            Log.w(TAG, "bad discovery packet", error);
        }
    }

    private void emitRooms() {
        JSONArray rooms = new JSONArray();
        long now = System.currentTimeMillis();
        synchronized (discoveredRooms) {
            List<String> stale = new ArrayList<>();
            for (Map.Entry<String, Long> entry : discoveredSeen.entrySet()) {
                if (now - entry.getValue() > 7000) stale.add(entry.getKey());
            }
            for (String key : stale) {
                discoveredSeen.remove(key);
                discoveredRooms.remove(key);
            }
            for (JSONObject room : discoveredRooms.values()) {
                rooms.put(room);
            }
        }
        JSONObject event = event("discovered");
        try {
            event.put("rooms", rooms);
        } catch (Exception ignored) {
        }
        emit(event);
    }

    private void startBroadcast() {
        stopBroadcast();
        discoveryBroadcastThread = new Thread(() -> {
            DatagramSocket socket = null;
            try {
                socket = new DatagramSocket();
                socket.setBroadcast(true);
                discoveryBroadcastSocket = socket;
                String ip = getLocalIp();
                if (ip.isEmpty()) return;
                while (hosting) {
                    JSONObject message = new JSONObject();
                    message.put("app", "moenote");
                    message.put("kind", "room");
                    message.put("code", roomCode);
                    message.put("name", deviceName);
                    message.put("ip", ip);
                    message.put("port", PORT);
                    message.put("ts", System.currentTimeMillis());
                    byte[] data = message.toString().getBytes(StandardCharsets.UTF_8);
                    socket.send(new DatagramPacket(
                        data,
                        data.length,
                        InetAddress.getByName("255.255.255.255"),
                        DISCOVERY_PORT
                    ));
                    Thread.sleep(1200);
                }
            } catch (Exception error) {
                if (hosting) Log.w(TAG, "discovery broadcast failed", error);
            } finally {
                closeQuietly(socket);
                discoveryBroadcastSocket = null;
            }
        }, "MoenoteLanBroadcast");
        discoveryBroadcastThread.start();
    }

    private void stopBroadcast() {
        closeQuietly(discoveryBroadcastSocket);
        discoveryBroadcastSocket = null;
        Thread thread = discoveryBroadcastThread;
        discoveryBroadcastThread = null;
        if (thread != null) thread.interrupt();
    }

    public void leave() {
        stopInternal(true);
    }

    public void shutdown() {
        stopInternal(false);
    }

    private void stopInternal(boolean notify) {
        hosting = false;
        joining = false;
        guestConnected = false;
        stopBroadcast();
        stopDiscovery();

        ServerSocket server = serverSocket;
        serverSocket = null;
        closeQuietly(server);

        Client guest = guestClient;
        guestClient = null;
        if (guest != null) guest.close();
        closeQuietly(guestSocket);
        guestSocket = null;

        for (Client client : clients) {
            client.close();
        }
        clients.clear();
        roomCode = "";
        hostAddress = "";
        if (notify) {
            emit(event("left"));
        }
    }

    private void acceptLoop() {
        while (hosting) {
            try {
                ServerSocket server = serverSocket;
                if (server == null || server.isClosed()) break;
                Socket socket = server.accept();
                socket.setTcpNoDelay(true);
                socket.setSoTimeout(12000);
                Thread thread = new Thread(() -> handleHostClient(socket), "MoenoteLanClient");
                thread.start();
            } catch (IOException error) {
                if (hosting) Log.w(TAG, "accept failed", error);
            }
        }
    }

    private void handleHostClient(Socket socket) {
        Client client = null;
        try {
            client = new Client(socket);
            String line = client.reader.readLine();
            if (line == null) return;
            JSONObject join = new JSONObject(line);
            if (!"join".equals(join.optString("type", ""))) return;
            if (!roomCode.equals(join.optString("code", ""))) {
                JSONObject error = event("error");
                error.put("message", "配对码不对");
                client.send(error);
                return;
            }
            JSONObject device = join.optJSONObject("device");
            client.name = cleanName(device == null ? "萌记 Android" : device.optString("name", "萌记 Android"));
            socket.setSoTimeout(0);
            clients.add(client);

            JSONObject welcome = event("welcome");
            welcome.put("code", roomCode);
            welcome.put("host", deviceName);
            welcome.put("peers", peersForGuest(client));
            welcome.put("payload", payloadObject(hostPayload));
            client.send(welcome);

            JSONObject guestPayload = join.optJSONObject("payload");
            if (guestPayload != null) {
                JSONObject payloadEvent = event("payload");
                payloadEvent.put("from", client.name);
                payloadEvent.put("payload", guestPayload);
                emit(payloadEvent);
            }
            sendPeersToAll();

            String incoming;
            while (hosting && (incoming = client.reader.readLine()) != null) {
                JSONObject message = new JSONObject(incoming);
                if ("push".equals(message.optString("type", ""))) {
                    JSONObject payload = message.optJSONObject("payload");
                    if (payload != null) {
                        JSONObject payloadEvent = event("payload");
                        payloadEvent.put("from", client.name);
                        payloadEvent.put("payload", payload);
                        emit(payloadEvent);
                        JSONObject relay = event("push");
                        relay.put("from", client.name);
                        relay.put("payload", payload);
                        for (Client other : clients) {
                            if (other != client) other.send(relay);
                        }
                    }
                } else if ("bye".equals(message.optString("type", ""))) {
                    break;
                }
            }
        } catch (Exception error) {
            Log.w(TAG, "host client failed", error);
        } finally {
            if (client != null) {
                clients.remove(client);
                client.close();
            }
            if (hosting) sendPeersToAll();
        }
    }

    private JSONArray peersForGuest(Client joiningClient) {
        JSONArray peers = new JSONArray();
        peers.put(deviceName);
        for (Client client : clients) {
            if (client != joiningClient && client.name != null) peers.put(client.name);
        }
        return peers;
    }

    private JSONArray guestNames() {
        JSONArray peers = new JSONArray();
        for (Client client : clients) {
            if (client.name != null) peers.put(client.name);
        }
        return peers;
    }

    private void sendPeersToAll() {
        JSONObject hostEvent = event("peers");
        try {
            hostEvent.put("peers", guestNames());
        } catch (Exception ignored) {
        }
        emit(hostEvent);

        for (Client client : clients) {
            JSONObject guestEvent = event("peers");
            JSONArray peers = new JSONArray();
            peers.put(deviceName);
            for (Client other : clients) {
                if (other != client && other.name != null) peers.put(other.name);
            }
            try {
                guestEvent.put("peers", peers);
            } catch (Exception ignored) {
            }
            client.send(guestEvent);
        }
    }

    private JSONObject payloadObject(String payload) {
        try {
            return new JSONObject(payload == null || payload.isEmpty() ? "{}" : payload);
        } catch (Exception error) {
            return new JSONObject();
        }
    }

    private String cleanPayload(String payload) {
        if (payload == null || payload.isEmpty()) return "{}";
        try {
            return new JSONObject(payload).toString();
        } catch (Exception error) {
            return "{}";
        }
    }

    private String cleanName(String name) {
        String value = name == null ? "" : name.trim();
        if (value.isEmpty()) return "萌记 Android";
        return value.length() > 24 ? value.substring(0, 24) : value;
    }

    private JSONObject event(String type) {
        JSONObject object = new JSONObject();
        try {
            object.put("type", type);
        } catch (Exception ignored) {
        }
        return object;
    }

    private void emit(JSONObject event) {
        try {
            listener.onEvent(event.toString());
        } catch (Exception error) {
            Log.w(TAG, "event listener failed", error);
        }
    }

    private void emitError(String message) {
        JSONObject event = event("error");
        try {
            event.put("message", message);
        } catch (Exception ignored) {
        }
        emit(event);
    }

    private static void closeQuietly(ServerSocket socket) {
        if (socket == null) return;
        try {
            socket.close();
        } catch (IOException ignored) {
        }
    }

    private static void closeQuietly(Socket socket) {
        if (socket == null) return;
        try {
            socket.close();
        } catch (IOException ignored) {
        }
    }

    private static void closeQuietly(DatagramSocket socket) {
        if (socket == null) return;
        try {
            socket.close();
        } catch (Exception ignored) {
        }
    }

    private static class Client {
        final Socket socket;
        final BufferedReader reader;
        final PrintWriter writer;
        volatile String name;

        Client(Socket socket) throws IOException {
            this.socket = socket;
            this.reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            this.writer = new PrintWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8), true);
        }

        synchronized void send(JSONObject message) {
            try {
                writer.println(message.toString());
                writer.flush();
            } catch (Exception error) {
                Log.w(TAG, "send failed", error);
            }
        }

        void close() {
            try {
                socket.close();
            } catch (IOException ignored) {
            }
        }
    }
}
