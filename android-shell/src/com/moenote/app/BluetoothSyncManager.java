package com.moenote.app;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.UUID;

/**
 * Direct phone-to-phone sync over classic Bluetooth RFCOMM. Both phones must
 * be paired in system settings first; the app then list pairs and connects.
 */
public class BluetoothSyncManager {
    public interface Listener {
        void onEvent(String eventJson);
    }

    private static final String TAG = "MoenoteBt";
    private static final UUID SERVICE_UUID = UUID.fromString("8f7c4c2a-7b1e-4b6e-9a3d-2d1f7e6a9c10");
    private static final String SERVICE_NAME = "MoenoteSync";

    private final Context context;
    private final Listener listener;
    private volatile BluetoothServerSocket serverSocket;
    private volatile BluetoothSocket socket;
    private volatile Thread serverThread;
    private volatile Thread clientThread;
    private volatile boolean hosting;
    private volatile boolean connected;
    private volatile String hostName = "";
    private volatile String deviceName = "萌记 Android";
    private volatile String hostPayload = "{}";

    public BluetoothSyncManager(Context context, Listener listener) {
        this.context = context.getApplicationContext();
        this.listener = listener;
    }

    public void listDevices() {
        BluetoothAdapter adapter = adapter();
        if (adapter == null) {
            emitError("这台手机不支持蓝牙");
            return;
        }
        if (!hasPermission()) {
            emitError("需要蓝牙权限，请允许后重试");
            return;
        }
        try {
            if (!adapter.isEnabled()) {
                emitError("请先打开蓝牙");
                return;
            }
            JSONArray devices = new JSONArray();
            Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            if (bonded != null) {
                for (BluetoothDevice device : bonded) {
                    String name;
                    try {
                        name = device.getName();
                    } catch (Exception error) {
                        name = "未命名设备";
                    }
                    if (name == null || name.isEmpty()) name = "未命名设备";
                    JSONObject item = new JSONObject();
                    item.put("name", name);
                    item.put("address", device.getAddress());
                    devices.put(item);
                }
            }
            JSONObject event = event("devices");
            event.put("devices", devices);
            event.put("enabled", true);
            emit(event);
        } catch (Exception error) {
            Log.e(TAG, "list devices failed", error);
            emitError("读取已配对设备失败");
        }
    }

    public void startHost(String name, String payload) {
        stopInternal(false);
        BluetoothAdapter adapter = adapter();
        if (adapter == null) {
            emitError("这台手机不支持蓝牙");
            return;
        }
        if (!hasPermission()) {
            emitError("需要蓝牙权限，请允许后重试");
            return;
        }
        try {
            if (!adapter.isEnabled()) {
                emitError("请先打开蓝牙");
                return;
            }
            deviceName = cleanName(name);
            hostPayload = cleanPayload(payload);
            BluetoothServerSocket server = adapter.listenUsingRfcommWithServiceRecord(SERVICE_NAME, SERVICE_UUID);
            serverSocket = server;
            hosting = true;
            JSONObject event = event("hosting");
            event.put("name", adapter.getName() == null ? deviceName : adapter.getName());
            emit(event);
            serverThread = new Thread(() -> {
                while (hosting) {
                    BluetoothSocket accepted = null;
                    try {
                        accepted = server.accept();
                        socket = accepted;
                        connected = true;
                        Client client = new Client(accepted);
                        String line = client.reader.readLine();
                        if (line == null) throw new IOException("empty handshake");
                        JSONObject join = new JSONObject(line);
                        if (!"join".equals(join.optString("type", ""))) throw new IOException("bad handshake");
                        JSONObject device = join.optJSONObject("device");
                        client.name = cleanName(device == null ? "萌记手机" : device.optString("name", "萌记手机"));

                        JSONObject welcome = event("welcome");
                        welcome.put("name", deviceName);
                        welcome.put("peers", new JSONArray().put(deviceName));
                        welcome.put("payload", payloadObject(hostPayload));
                        client.send(welcome);

                        JSONObject guestPayload = join.optJSONObject("payload");
                        if (guestPayload != null) {
                            JSONObject payloadEvent = event("payload");
                            payloadEvent.put("from", client.name);
                            payloadEvent.put("payload", guestPayload);
                            emit(payloadEvent);
                        }
                        JSONObject peers = event("peers");
                        peers.put("peers", new JSONArray().put(client.name));
                        emit(peers);

                        String incoming;
                        while (hosting && (incoming = client.reader.readLine()) != null) {
                            JSONObject message = new JSONObject(incoming);
                            if ("push".equals(message.optString("type", ""))) {
                                JSONObject incomingPayload = message.optJSONObject("payload");
                                if (incomingPayload != null) {
                                    JSONObject payloadEvent = event("payload");
                                    payloadEvent.put("from", client.name);
                                    payloadEvent.put("payload", incomingPayload);
                                    emit(payloadEvent);
                                }
                            } else if ("bye".equals(message.optString("type", ""))) {
                                break;
                            }
                        }
                    } catch (Exception error) {
                        if (hosting) Log.w(TAG, "bt host connection ended", error);
                    } finally {
                        connected = false;
                        closeQuietly(accepted);
                        socket = null;
                        if (hosting) {
                            try {
                                JSONObject peers = event("peers");
                                peers.put("peers", new JSONArray());
                                emit(peers);
                            } catch (Exception ignored) {
                            }
                        }
                    }
                }
            }, "MoenoteBtServer");
            serverThread.start();
        } catch (Exception error) {
            Log.e(TAG, "start bt host failed", error);
            hosting = false;
            closeQuietly(serverSocket);
            serverSocket = null;
            emitError("无法创建蓝牙房间，请确认已配对并打开蓝牙");
        }
    }

    public void connect(String address, String name, String payload) {
        stopInternal(false);
        BluetoothAdapter adapter = adapter();
        if (adapter == null) {
            emitError("这台手机不支持蓝牙");
            return;
        }
        if (!hasPermission()) {
            emitError("需要蓝牙权限，请允许后重试");
            return;
        }
        try {
            if (!adapter.isEnabled()) {
                emitError("请先打开蓝牙");
                return;
            }
            deviceName = cleanName(name);
            hostName = cleanName(name);
            JSONObject connecting = event("connecting");
            connecting.put("name", name);
            emit(connecting);

            BluetoothDevice device = adapter.getRemoteDevice(address);
            if (device.getBondState() != BluetoothDevice.BOND_BONDED) {
                emitError("请先在系统蓝牙里配对两台手机");
                return;
            }
            BluetoothSocket clientSocket = device.createRfcommSocketToServiceRecord(SERVICE_UUID);
            socket = clientSocket;
            clientThread = new Thread(() -> {
                try {
                    clientSocket.connect();
                    connected = true;
                    Client client = new Client(clientSocket);
                    JSONObject join = event("join");
                    JSONObject deviceInfo = new JSONObject();
                    deviceInfo.put("id", address);
                    deviceInfo.put("name", deviceName);
                    join.put("device", deviceInfo);
                    join.put("payload", payloadObject(payload));
                    client.send(join);

                    String line;
                    while (hosting == false && (line = client.reader.readLine()) != null) {
                        JSONObject message = new JSONObject(line);
                        String type = message.optString("type", "");
                        if ("welcome".equals(type)) {
                            JSONObject joined = event("joined");
                            joined.put("name", message.optString("name", hostName));
                            joined.put("peers", message.optJSONArray("peers") == null
                                ? new JSONArray().put(message.optString("name", hostName))
                                : message.optJSONArray("peers"));
                            joined.put("payload", message.optJSONObject("payload") == null
                                ? new JSONObject()
                                : message.optJSONObject("payload"));
                            emit(joined);
                        } else if ("push".equals(type)) {
                            JSONObject payloadEvent = event("payload");
                            payloadEvent.put("from", message.optString("from", hostName));
                            payloadEvent.put("payload", message.optJSONObject("payload") == null
                                ? new JSONObject()
                                : message.optJSONObject("payload"));
                            emit(payloadEvent);
                        } else if ("error".equals(type)) {
                            emitError(message.optString("message", "连接失败"));
                            break;
                        }
                    }
                    if (connected && !hosting) emit(event("left"));
                } catch (Exception error) {
                    Log.e(TAG, "bt client failed", error);
                    emitError(connected ? "蓝牙连接已断开" : "连接失败，请确认两台手机已配对");
                } finally {
                    connected = false;
                    closeQuietly(clientSocket);
                    socket = null;
                }
            }, "MoenoteBtClient");
            clientThread.start();
        } catch (Exception error) {
            Log.e(TAG, "bt connect failed", error);
            emitError("无法连接这台手机，请先在系统蓝牙里配对");
        }
    }

    public void push(String payload) {
        Client client = currentClient;
        if (client == null || !connected) return;
        JSONObject message = event("push");
        try {
            message.put("from", deviceName);
            message.put("payload", payloadObject(payload));
        } catch (Exception ignored) {
        }
        client.send(message);
    }

    private volatile Client currentClient;

    public void leave() {
        stopInternal(true);
    }

    public void shutdown() {
        stopInternal(false);
    }

    private void stopInternal(boolean notify) {
        hosting = false;
        connected = false;
        closeQuietly(serverSocket);
        serverSocket = null;
        Client client = currentClient;
        currentClient = null;
        if (client != null) client.close();
        closeQuietly(socket);
        socket = null;
        if (notify) emit(event("left"));
    }

    private BluetoothAdapter adapter() {
        BluetoothManager manager = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
        return manager == null ? null : manager.getAdapter();
    }

    private boolean hasPermission() {
        if (Build.VERSION.SDK_INT < 31) return true;
        return context.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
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

    private static void closeQuietly(BluetoothServerSocket socket) {
        if (socket == null) return;
        try {
            socket.close();
        } catch (IOException ignored) {
        }
    }

    private static void closeQuietly(BluetoothSocket socket) {
        if (socket == null) return;
        try {
            socket.close();
        } catch (IOException ignored) {
        }
    }

    private class Client {
        final BluetoothSocket socket;
        final BufferedReader reader;
        final PrintWriter writer;
        volatile String name;

        Client(BluetoothSocket socket) throws IOException {
            this.socket = socket;
            this.reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            this.writer = new PrintWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8), true);
            currentClient = this;
        }

        synchronized void send(JSONObject message) {
            try {
                writer.println(message.toString());
                writer.flush();
            } catch (Exception error) {
                Log.w(TAG, "bt send failed", error);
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
