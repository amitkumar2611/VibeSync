package app.vibesync.studio;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.transformer.*;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.util.UUID;

/** The bridge only writes into its own cache. No paths from the WebView. */
@androidx.annotation.OptIn(markerClass = androidx.media3.common.util.UnstableApi.class)
@CapacitorPlugin(name = "StudioExport")
public class StudioExport extends Plugin {
    private File working, ready;
    private int expected;
    private volatile Transformer transformer;
    private volatile boolean converting;

    private File folder() {
        return new File(getContext().getCacheDir(), "exports");
    }

    @Override public void load() {
        File[] files = folder().listFiles();
        if (files != null) for (File f : files) {
            if (f.lastModified() < System.currentTimeMillis() - 86400000L) f.delete();
        }
    }

    @PluginMethod public synchronized void begin(PluginCall call) {
        if (converting) { call.reject("Wait for the current video to finish."); return; }
        int size = call.getInt("size", 0);
        if (size < 1 || size > 128 * 1024 * 1024) {
            call.reject("Choose a shorter clip.");
            return;
        }
        if (working != null) working.delete();
        folder().mkdirs();
        String ext = call.getBoolean("mp4", false) ? ".mp4" : ".webm";
        working = new File(folder(), "VibeSync-" + UUID.randomUUID() + ext);
        ready = null;
        expected = size;
        call.resolve();
    }

    @PluginMethod public synchronized void append(PluginCall call) {
        String data = call.getString("data", "");
        if (working == null || data.isEmpty() || data.length() > 524288) {
            call.reject("Invalid export data.");
            return;
        }
        try (FileOutputStream out = new FileOutputStream(working, true)) {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            if (working.length() + bytes.length > expected) throw new IOException();
            out.write(bytes);
        } catch (Exception e) {
            working.delete();
            working = null;
            call.reject("Unable to write video. Check free space.");
            return;
        }
        call.resolve();
    }

    @PluginMethod public synchronized void finish(PluginCall call) {
        if (working == null || working.length() != expected) {
            call.reject("Incomplete export.");
            return;
        }
        File input = working;
        working = null;
        if (input.getName().endsWith(".mp4")) {
            complete(call, input);
            return;
        }
        // WebViews without MP4 recording can still use the device's AVC/AAC encoders.
        converting = true;
        File output = new File(folder(), input.getName().replace(".webm", ".mp4"));
        getActivity().runOnUiThread(() -> {
            try {
                transformer = new Transformer.Builder(getContext())
                    .setVideoMimeType(MimeTypes.VIDEO_H264)
                    .setAudioMimeType(MimeTypes.AUDIO_AAC)
                    .addListener(new Transformer.Listener() {
                        @Override public void onCompleted(Composition c, ExportResult r) {
                            if (output.length() > 0) {
                                input.delete();
                                complete(call, output);
                            } else complete(call, input);
                        }
                        @Override public void onError(Composition c, ExportResult r, ExportException error) {
                            output.delete();
                            complete(call, input);
                        }
                    }).build();
                transformer.start(MediaItem.fromUri(Uri.fromFile(input)), output.getAbsolutePath());
            } catch (RuntimeException e) {
                output.delete();
                complete(call, input);
            }
        });
    }

    @Override protected void handleOnDestroy() {
        if (transformer != null) transformer.cancel();
    }

    private synchronized void complete(PluginCall call, File file) {
        transformer = null;
        converting = false;
        ready = file;
        JSObject result = new JSObject();
        result.put("uri", Uri.fromFile(ready).toString());
        call.resolve(result);
    }

    @PluginMethod public synchronized void save(PluginCall call) {
        if (ready == null || !ready.isFile()) {
            call.reject("Export the video first.");
            return;
        }
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues row = new ContentValues();
        row.put(MediaStore.Video.Media.DISPLAY_NAME, ready.getName());
        row.put(MediaStore.Video.Media.MIME_TYPE, ready.getName().endsWith(".mp4") ? "video/mp4" : "video/webm");
        row.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/VibeSync");
        row.put(MediaStore.Video.Media.IS_PENDING, 1);
        Uri uri = null;
        try {
            uri = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, row);
            if (uri == null) throw new IOException();
            try (InputStream in = new FileInputStream(ready); OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new IOException();
                byte[] buf = new byte[65536];
                for (int count; (count = in.read(buf)) != -1; ) out.write(buf, 0, count);
            }
            row.clear();
            row.put(MediaStore.Video.Media.IS_PENDING, 0);
            if (resolver.update(uri, row, null, null) < 1) throw new IOException();
            call.resolve();
        } catch (Exception e) {
            if (uri != null) resolver.delete(uri, null, null);
            call.reject("Could not save to Movies. Check free space.");
        }
    }
}
