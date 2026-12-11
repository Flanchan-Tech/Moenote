package com.moenote.app;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String LOCAL_ORIGIN = "https://moenote.local";
    private static final String LOCAL_URL = LOCAL_ORIGIN + "/index.html";
    private static final int REQUEST_FILE = 1001;
    private static final int REQUEST_BLUETOOTH = 1002;
    private static final int REQUEST_LOCATION = 1003;
    private static final int REQUEST_SAVE_FILE = 1004;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private byte[] pendingSaveBytes;
    private String pendingSaveMime;
    private String serverHost = "moenote.local";
    private boolean localMode = true;
    private LanSyncManager lanSyncManager;
    private BluetoothSyncManager bluetoothSyncManager;
    private int statusBarHeightCss = 24;
    private boolean darkMode = false;
    private boolean drawerOpen = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false);
        } else {
            window.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
            );
        }

        String remote = getIntent() == null ? null : getIntent().getStringExtra("server");
        boolean remoteMode = remote != null && (remote.startsWith("http://") || remote.startsWith("https://"));
        localMode = !remoteMode;
        String url = remoteMode ? remote : LOCAL_URL;
        Uri parsed = Uri.parse(url);
        if (parsed.getHost() != null) serverHost = parsed.getHost();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(231, 213, 229));
        webView.setWebContentsDebuggingEnabled(true);
        try {
            PackageInfo packageInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
            SharedPreferences nativePrefs = getSharedPreferences("moenote_native", MODE_PRIVATE);
            int lastVersion = nativePrefs.getInt("version_code", -1);
            if (lastVersion != packageInfo.versionCode) {
                webView.clearCache(true);
                nativePrefs.edit().putInt("version_code", packageInfo.versionCode).apply();
            }
        } catch (Exception error) {
            Log.w("MoenoteWeb", "version cache check failed", error);
        }

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setUserAgentString(settings.getUserAgentString() + " MoenoteAndroid/1.3");
        webView.addJavascriptInterface(new NativeBridge(), "MoenoteNative");

        lanSyncManager = new LanSyncManager(this, event -> runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(
                    "window.MoenoteLanNative && window.MoenoteLanNative.onEvent("
                        + JSONObject.quote(event)
                        + ");",
                    null
                );
            }
        }));

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public String getLocalIp() {
                return lanSyncManager == null ? "" : lanSyncManager.getLocalIp();
            }

            @JavascriptInterface
            public void startHost(String name, String payload) {
                if (lanSyncManager != null) lanSyncManager.startHost(name, payload);
            }

            @JavascriptInterface
            public void joinRoom(String host, String code, String name, String payload) {
                if (lanSyncManager != null) lanSyncManager.joinRoom(host, code, name, payload);
            }

            @JavascriptInterface
            public void push(String payload) {
                if (lanSyncManager != null) lanSyncManager.push(payload);
            }

            @JavascriptInterface
            public void leave() {
                if (lanSyncManager != null) lanSyncManager.leave();
            }

            @JavascriptInterface
            public void startDiscovery() {
                if (lanSyncManager != null) lanSyncManager.startDiscovery();
            }

            @JavascriptInterface
            public void stopDiscovery() {
                if (lanSyncManager != null) lanSyncManager.stopDiscovery();
            }
        }, "MoenoteLan");

        bluetoothSyncManager = new BluetoothSyncManager(this, event -> runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(
                    "window.MoenoteBluetoothNative && window.MoenoteBluetoothNative.onEvent("
                        + JSONObject.quote(event)
                        + ");",
                    null
                );
            }
        }));

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void requestPermissions() {
                runOnUiThread(() -> requestBluetoothPermissions());
            }

            @JavascriptInterface
            public void listDevices() {
                if (bluetoothSyncManager != null) bluetoothSyncManager.listDevices();
            }

            @JavascriptInterface
            public void startHost(String name, String payload) {
                if (bluetoothSyncManager != null) bluetoothSyncManager.startHost(name, payload);
            }

            @JavascriptInterface
            public void connect(String address, String name, String payload) {
                if (bluetoothSyncManager != null) bluetoothSyncManager.connect(address, name, payload);
            }

            @JavascriptInterface
            public void push(String payload) {
                if (bluetoothSyncManager != null) bluetoothSyncManager.push(payload);
            }

            @JavascriptInterface
            public void leave() {
                if (bluetoothSyncManager != null) bluetoothSyncManager.leave();
            }

            @JavascriptInterface
            public void openSettings() {
                runOnUiThread(() -> {
                    try {
                        startActivity(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS));
                    } catch (Exception error) {
                        Toast.makeText(MainActivity.this, "无法打开蓝牙设置", Toast.LENGTH_SHORT).show();
                    }
                });
            }
        }, "MoenoteBluetooth");

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void requestCity() {
                runOnUiThread(() -> requestCityLocation());
            }
        }, "MoenoteLocation");

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void get(String url, String requestId) {
                new Thread(() -> httpGet(url, requestId), "MoenoteHttp").start();
            }
        }, "MoenoteHttp");

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void get() {
                new Thread(MainActivity.this::emitStorageUsage, "MoenoteStorage").start();
            }
        }, "MoenoteStorage");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUri(request.getUrl());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUri(Uri.parse(url));
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!localMode) return null;
                boolean rsc = request.getRequestHeaders().containsKey("RSC");
                return serveAsset(request.getUrl(), rsc);
            }

            @Override
            public void onPageFinished(WebView view, String urlValue) {
                injectNativeLayout();
                Log.d("MoenoteWeb", "page finished: " + urlValue + " title=" + view.getTitle());
                view.evaluateJavascript(
                    "(function(){return JSON.stringify({href:location.href,state:document.readyState,body:document.body?document.body.className:'',boot:typeof window.__next_f,scripts:document.scripts.length,status:(document.querySelector('.statusbar__time')||{}).textContent||''})})()",
                    value -> Log.d("MoenoteWeb", "state=" + value)
                );
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    Log.e("MoenoteWeb", "main frame error: " + error.getDescription() + " url=" + request.getUrl());
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage message) {
                Log.d("MoenoteWeb", "console " + message.message() + " @" + message.lineNumber());
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    startActivityForResult(Intent.createChooser(intent, "选择文件"), REQUEST_FILE);
                    return true;
                } catch (Exception error) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "无法打开文件选择器", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }
        });

        webView.setDownloadListener((downloadUrl, userAgent, contentDisposition, mimeType, contentLength) -> {
            if (downloadUrl != null && downloadUrl.startsWith("http")) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(downloadUrl)));
                } catch (Exception error) {
                    Toast.makeText(this, "无法打开下载链接", Toast.LENGTH_SHORT).show();
                }
            } else {
                Toast.makeText(this, "这个文件由网页内部生成，暂不支持直接保存", Toast.LENGTH_SHORT).show();
            }
        });

        setContentView(webView);
        webView.setOnApplyWindowInsetsListener((view, insets) -> {
            int topPx = Build.VERSION.SDK_INT >= 30
                ? insets.getInsets(WindowInsets.Type.statusBars()).top
                : insets.getSystemWindowInsetTop();
            float density = getResources().getDisplayMetrics().density;
            if (topPx > 0) {
                statusBarHeightCss = Math.max(1, Math.round(topPx / density));
            }
            injectNativeLayout();
            return insets;
        });
        webView.requestApplyInsets();
        applySystemBarAppearance(false);
        Log.d("MoenoteWeb", "loading " + url + " js=" + settings.getJavaScriptEnabled());
        webView.loadUrl(url);
    }

    private void injectNativeLayout() {
        if (webView == null) return;
        String js = "(function(){var d=document.documentElement;if(!d)return;"
            + "d.classList.add('is-android');"
            + "d.style.setProperty('--android-status-bar-height','" + statusBarHeightCss + "px');"
            + "})()";
        webView.evaluateJavascript(js, null);
    }

    private void applySystemBarAppearance(boolean dark) {
        darkMode = dark;
        boolean lightIcons = darkMode || drawerOpen;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getDecorView().getWindowInsetsController();
            if (controller != null) {
                int darkIcons = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(lightIcons ? 0 : darkIcons, darkIcons);
                controller.show(WindowInsets.Type.statusBars());
            }
        } else {
            int flags = getWindow().getDecorView().getSystemUiVisibility();
            if (!lightIcons && Build.VERSION.SDK_INT >= 23) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            if (!lightIcons && Build.VERSION.SDK_INT >= 26) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            } else {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            getWindow().getDecorView().setSystemUiVisibility(flags);
        }
    }

    public class NativeBridge {
        @JavascriptInterface
        public void setDarkMode(boolean dark) {
            runOnUiThread(() -> applySystemBarAppearance(dark));
        }

        @JavascriptInterface
        public void setDrawerOpen(boolean open) {
            runOnUiThread(() -> {
                drawerOpen = open;
                applySystemBarAppearance(darkMode);
            });
        }

        @JavascriptInterface
        public void saveFile(String name, String base64Data, String mimeType) {
            runOnUiThread(() -> {
                try {
                    pendingSaveBytes = Base64.decode(base64Data, Base64.DEFAULT);
                    pendingSaveMime = mimeType == null || mimeType.isEmpty()
                        ? "application/octet-stream" : mimeType;
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType(pendingSaveMime);
                    intent.putExtra(Intent.EXTRA_TITLE, name);
                    startActivityForResult(intent, REQUEST_SAVE_FILE);
                } catch (Exception error) {
                    pendingSaveBytes = null;
                    Log.e("MoenoteNative", "save file failed", error);
                    Toast.makeText(MainActivity.this, "无法打开保存窗口", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void shareFile(String name, String base64Data, String mimeType) {
            runOnUiThread(() -> {
                if (android.os.Build.VERSION.SDK_INT < 29) {
                    Toast.makeText(MainActivity.this, "系统分享需要 Android 10 及以上", Toast.LENGTH_LONG).show();
                    return;
                }
                try {
                    byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Moenote");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) throw new IllegalStateException("cannot create file");
                    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                        if (out == null) throw new IllegalStateException("cannot open file");
                        out.write(bytes);
                    }
                    Intent share = new Intent(Intent.ACTION_SEND);
                    share.setType(mimeType);
                    share.putExtra(Intent.EXTRA_STREAM, uri);
                    share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(share, "分享萌记同步包"));
                    Toast.makeText(MainActivity.this, "已打开系统分享，可选择蓝牙 / 附近分享", Toast.LENGTH_LONG).show();
                } catch (Exception error) {
                    Log.e("MoenoteNative", "share failed", error);
                    Toast.makeText(MainActivity.this, "分享失败，请稍后再试", Toast.LENGTH_LONG).show();
                }
            });
        }
    }

    private void emitStorageUsage() {
        try {
            StatFs stat = new StatFs(Environment.getDataDirectory().getPath());
            long total = stat.getTotalBytes();
            long free = stat.getAvailableBytes();
            File dataDir = getFilesDir() == null ? null : getFilesDir().getParentFile();
            long appData = directorySize(dataDir);
            long apk = 0;
            try {
                apk = new File(getPackageManager().getApplicationInfo(getPackageName(), 0).sourceDir).length();
            } catch (Exception ignored) {
            }
            JSONObject result = new JSONObject();
            result.put("type", "storage");
            result.put("total", total);
            result.put("free", free);
            result.put("app", appData);
            result.put("apk", apk);
            if (webView != null) {
                String js = "window.MoenoteStorageNative && window.MoenoteStorageNative.onEvent("
                    + JSONObject.quote(result.toString())
                    + ");";
                webView.post(() -> webView.evaluateJavascript(js, null));
            }
        } catch (Exception error) {
            Log.w("MoenoteStorage", "storage lookup failed", error);
        }
    }

    private long directorySize(File file) {
        if (file == null || !file.exists()) return 0;
        if (file.isFile()) return file.length();
        long size = 0;
        File[] children;
        try {
            children = file.listFiles();
        } catch (Exception error) {
            return 0;
        }
        if (children == null) return 0;
        for (File child : children) {
            size += directorySize(child);
        }
        return size;
    }

    private void httpGet(String url, String requestId) {
        int status = 0;
        String body = "";
        String errorMessage = "";
        HttpURLConnection connection = null;
        try {
            if (url == null || !url.startsWith("https://")) {
                throw new IOException("only HTTPS is allowed");
            }
            connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setRequestMethod("GET");
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(20000);
            connection.setRequestProperty("User-Agent", "Moenote/1.4.9 (Android)");
            connection.setRequestProperty("Accept", "application/json,text/plain,*/*");
            status = connection.getResponseCode();
            InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
            if (stream != null) {
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, "UTF-8"))) {
                    StringBuilder builder = new StringBuilder();
                    String line;
                    while ((line = reader.readLine()) != null) {
                        builder.append(line).append('\n');
                    }
                    body = builder.toString();
                }
            }
        } catch (Exception error) {
            Log.w("MoenoteHttp", "request failed", error);
            errorMessage = error.getMessage() == null ? "request failed" : error.getMessage();
        } finally {
            if (connection != null) connection.disconnect();
        }
        emitHttpResult(requestId, status, body, errorMessage);
    }

    private void emitHttpResult(String requestId, int status, String body, String errorMessage) {
        if (webView == null) return;
        try {
            JSONObject result = new JSONObject();
            result.put("id", requestId);
            result.put("status", status);
            result.put("body", body == null ? "" : body);
            result.put("error", errorMessage == null ? "" : errorMessage);
            String js = "window.MoenoteHttpNative && window.MoenoteHttpNative.onResult("
                + JSONObject.quote(result.toString())
                + ");";
            webView.post(() -> webView.evaluateJavascript(js, null));
        } catch (Exception error) {
            Log.w("MoenoteHttp", "emit failed", error);
        }
    }

    private void requestCityLocation() {
        if (Build.VERSION.SDK_INT >= 23) {
            boolean fine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            boolean coarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            if (!fine && !coarse) {
                requestPermissions(
                    new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION},
                    REQUEST_LOCATION
                );
                return;
            }
        }
        resolveCityLocation();
    }

    private void resolveCityLocation() {
        LocationManager manager = (LocationManager) getSystemService(LOCATION_SERVICE);
        if (manager == null) {
            emitLocationError("这台设备没有定位服务");
            return;
        }
        try {
            boolean enabled = manager.isProviderEnabled(LocationManager.GPS_PROVIDER)
                || manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
            if (!enabled) {
                emitLocationError("请先在系统设置里打开手机定位");
                return;
            }
            Location best = null;
            for (String provider : manager.getProviders(true)) {
                Location location = manager.getLastKnownLocation(provider);
                if (location != null && (best == null || location.getTime() > best.getTime())) {
                    best = location;
                }
            }
            if (best != null) {
                geocodeLocation(best);
                return;
            }

            String provider = manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
                ? LocationManager.NETWORK_PROVIDER
                : LocationManager.GPS_PROVIDER;
            final boolean[] done = {false};
            final LocationListener listener = new LocationListener() {
                @Override
                public void onLocationChanged(Location location) {
                    if (done[0]) return;
                    done[0] = true;
                    manager.removeUpdates(this);
                    geocodeLocation(location);
                }

                @Override
                public void onStatusChanged(String providerName, int status, Bundle extras) {
                }

                @Override
                public void onProviderEnabled(String providerName) {
                }

                @Override
                public void onProviderDisabled(String providerName) {
                }
            };
            manager.requestSingleUpdate(provider, listener, Looper.getMainLooper());
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                if (done[0]) return;
                done[0] = true;
                manager.removeUpdates(listener);
                emitLocationError("定位超时，请打开系统定位后再试，或手动输入城市");
            }, 12000);
        } catch (Exception error) {
            Log.w("MoenoteLocation", "location lookup failed", error);
            emitLocationError("读取定位失败，请检查定位权限");
        }
    }

    private void geocodeLocation(Location location) {
        final double latitude = location.getLatitude();
        final double longitude = location.getLongitude();
        new Thread(() -> {
            try {
                Geocoder geocoder = new Geocoder(this, Locale.getDefault());
                List<Address> addresses = geocoder.getFromLocation(latitude, longitude, 1);
                if (addresses == null || addresses.isEmpty()) {
                    emitLocationError("无法从定位解析城市，请手动输入");
                    return;
                }
                Address address = addresses.get(0);
                String city = address.getLocality();
                if (city == null || city.trim().isEmpty()) city = address.getSubAdminArea();
                if (city == null || city.trim().isEmpty()) city = address.getAdminArea();
                if (city == null || city.trim().isEmpty()) {
                    emitLocationError("无法从定位解析城市，请手动输入");
                    return;
                }
                emitLocationCity(city.trim());
            } catch (Exception error) {
                Log.w("MoenoteLocation", "geocode failed", error);
                emitLocationError("定位解析失败，请手动输入城市");
            }
        }, "MoenoteGeocoder").start();
    }

    private void emitLocationCity(String city) {
        if (webView == null) return;
        String payload = "{\"type\":\"city\",\"city\":" + JSONObject.quote(city) + "}";
        webView.evaluateJavascript(
            "window.MoenoteLocationNative && window.MoenoteLocationNative.onEvent("
                + JSONObject.quote(payload)
                + ");",
            null
        );
    }

    private void emitLocationError(String message) {
        if (webView == null) return;
        String payload = "{\"type\":\"error\",\"message\":" + JSONObject.quote(message) + "}";
        webView.evaluateJavascript(
            "window.MoenoteLocationNative && window.MoenoteLocationNative.onEvent("
                + JSONObject.quote(payload)
                + ");",
            null
        );
    }

    private void requestBluetoothPermissions() {
        if (Build.VERSION.SDK_INT < 31) {
            emitBluetoothPermission(true);
            return;
        }
        if (checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED) {
            emitBluetoothPermission(true);
            return;
        }
        requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, REQUEST_BLUETOOTH);
    }

    private void emitBluetoothPermission(boolean granted) {
        if (webView == null) return;
        String payload = "{\"type\":\"permission\",\"granted\":" + granted + "}";
        webView.evaluateJavascript(
            "window.MoenoteBluetoothNative && window.MoenoteBluetoothNative.onEvent("
                + JSONObject.quote(payload)
                + ");",
            null
        );
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_BLUETOOTH) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            emitBluetoothPermission(granted);
        } else if (requestCode == REQUEST_LOCATION) {
            boolean granted = false;
            for (int result : grantResults) {
                if (result == PackageManager.PERMISSION_GRANTED) granted = true;
            }
            if (granted) resolveCityLocation();
            else emitLocationError("需要定位权限才能自动识别城市");
        }
    }

    private WebResourceResponse serveAsset(Uri uri, boolean rsc) {
        if (uri == null || !"https".equalsIgnoreCase(uri.getScheme()) || !"moenote.local".equalsIgnoreCase(uri.getHost())) {
            return null;
        }
        String path = uri.getPath();
        if (path == null || path.isEmpty() || "/".equals(path)) {
            path = "/index.html";
        }
        if (path.contains("..")) return null;
        String relative = path.startsWith("/") ? path.substring(1) : path;
        if (relative.endsWith("/")) relative = relative + "index.html";

        InputStream stream = null;
        if (rsc) {
            if (relative.endsWith("index.html")) {
                stream = openAsset("web/" + relative.substring(0, relative.length() - "index.html".length()) + "index.txt");
            } else if (!relative.contains(".")) {
                stream = openAsset("web/" + relative + "/index.txt");
                if (stream == null) stream = openAsset("web/" + relative + ".txt");
            }
        }
        if (stream == null) {
            stream = openAsset("web/" + relative);
        }
        if (stream == null && !relative.contains(".")) {
            stream = openAsset("web/" + relative + "/index.html");
        }
        if (stream == null && !relative.contains(".")) {
            stream = openAsset("web/" + relative + ".html");
        }
        if (stream == null) {
            int pageMarker = relative.indexOf(".__PAGE__.txt");
            if (pageMarker > 0) {
                stream = openAsset("web/" + relative.substring(0, pageMarker) + "/__PAGE__.txt");
            }
        }
        if (stream == null) {
            int treeMarker = relative.indexOf("._tree.txt");
            if (treeMarker > 0) {
                stream = openAsset("web/" + relative.substring(0, treeMarker) + "/_tree.txt");
            }
        }
        if (stream == null) {
            Log.w("MoenoteWeb", "asset not found: " + relative);
            return null;
        }
        String mime = mimeFor(relative);
        String encoding = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") ? "UTF-8" : null;
        return new WebResourceResponse(mime, encoding, stream);
    }

    private InputStream openAsset(String path) {
        AssetManager assets = getAssets();
        try {
            return assets.open(path);
        } catch (IOException error) {
            return null;
        }
    }

    private String mimeFor(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) return "application/json";
        if (lower.endsWith(".txt")) return "text/plain";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        return "application/octet-stream";
    }

    private boolean handleUri(Uri uri) {
        if (uri == null) return true;
        String scheme = uri.getScheme();
        String host = uri.getHost();
        if (scheme == null) return true;
        if (("http".equals(scheme) || "https".equals(scheme)) && host != null && host.equals(serverHost)) {
            return false;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception error) {
            Toast.makeText(this, "无法打开这个链接", Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQUEST_SAVE_FILE) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingSaveBytes != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    if (out == null) throw new IllegalStateException("cannot open file");
                    out.write(pendingSaveBytes);
                    Toast.makeText(this, "备份已保存", Toast.LENGTH_LONG).show();
                } catch (Exception error) {
                    Log.e("MoenoteNative", "write backup failed", error);
                    Toast.makeText(this, "备份保存失败", Toast.LENGTH_LONG).show();
                }
            } else {
                Toast.makeText(this, "已取消备份", Toast.LENGTH_SHORT).show();
            }
            pendingSaveBytes = null;
            pendingSaveMime = null;
            return;
        }
        if (requestCode == REQUEST_FILE) {
            if (filePathCallback == null) return;
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView == null) {
            fallbackBack();
            return;
        }
        webView.evaluateJavascript(
            "(function(){try{return window.MoenoteBack ? window.MoenoteBack() : false;}catch(e){return false;}})()",
            value -> {
                if ("true".equals(value)) return;
                if (value != null && value.contains("exit")) {
                    fallbackBack();
                    return;
                }
                if (webView != null && webView.canGoBack()) webView.goBack();
                else fallbackBack();
            }
        );
    }

    @SuppressWarnings("deprecation")
    private void fallbackBack() {
        if (isFinishing()) return;
        super.onBackPressed();
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onDestroy() {
        if (lanSyncManager != null) {
            lanSyncManager.shutdown();
            lanSyncManager = null;
        }
        if (bluetoothSyncManager != null) {
            bluetoothSyncManager.shutdown();
            bluetoothSyncManager = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
