package org.capacitor.quasar.app;

import android.content.ContentResolver;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@CapacitorPlugin(name = "ShareReceiver")
public class ShareReceiverPlugin extends Plugin {
    private JSObject pendingShare;

    @PluginMethod
    public void getPendingShare(PluginCall call) {
        if (pendingShare == null) {
            Intent intent = getActivity().getIntent();
            if (isShareIntent(intent)) {
                try {
                    pendingShare = createSharePayload(intent);
                } catch (IOException | SecurityException error) {
                    call.reject("Could not read the shared content", error);
                    return;
                }
            }
        }

        JSObject result = pendingShare;
        pendingShare = null;
        if (result != null) {
            getActivity().setIntent(new Intent());
        }
        call.resolve(result == null ? new JSObject() : result);
    }

    @Override
    public void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (!isShareIntent(intent)) return;

        try {
            pendingShare = createSharePayload(intent);
            notifyListeners("shareReceived", pendingShare);
        } catch (IOException | SecurityException error) {
            JSObject result = new JSObject();
            result.put("message", "Could not read the shared content");
            notifyListeners("shareError", result);
        }
    }

    private boolean isShareIntent(Intent intent) {
        if (intent == null) return false;
        String action = intent.getAction();
        return Intent.ACTION_SEND.equals(action) || Intent.ACTION_SEND_MULTIPLE.equals(action);
    }

    private JSObject createSharePayload(Intent intent) throws IOException {
        JSObject payload = new JSObject();
        payload.put("id", UUID.randomUUID().toString());
        payload.put("text", getSharedText(intent));
        payload.put("subject", intent.getStringExtra(Intent.EXTRA_SUBJECT));

        ArrayList<Uri> uris = getSharedUris(intent);
        com.getcapacitor.JSArray files = new com.getcapacitor.JSArray();
        Set<String> seenUris = new HashSet<>();
        for (Uri uri : uris) {
            if (uri == null || !seenUris.add(uri.toString())) continue;
            files.put(readSharedFile(uri));
        }
        payload.put("files", files);
        return payload;
    }

    private String getSharedText(Intent intent) {
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        return text == null ? "" : text.toString();
    }

    private ArrayList<Uri> getSharedUris(Intent intent) {
        ArrayList<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
            ArrayList<Uri> sharedUris;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                sharedUris = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri.class);
            } else {
                //noinspection deprecation
                sharedUris = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            }
            if (sharedUris != null) uris.addAll(sharedUris);
        } else {
            Uri sharedUri;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                sharedUri = intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
            } else {
                //noinspection deprecation
                sharedUri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            }
            if (sharedUri != null) uris.add(sharedUri);
        }
        ClipData clipData = intent.getClipData();
        if (clipData != null) {
            for (int index = 0; index < clipData.getItemCount(); index++) {
                Uri uri = clipData.getItemAt(index).getUri();
                if (uri != null) uris.add(uri);
            }
        }
        return uris;
    }

    private JSObject readSharedFile(Uri uri) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        JSObject file = new JSObject();
        file.put("name", getFileName(uri));
        String mimeType = resolver.getType(uri);
        file.put("mimeType", mimeType == null ? "application/octet-stream" : mimeType);

        try (InputStream input = resolver.openInputStream(uri);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            if (input == null) throw new IOException("Could not open shared file");
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
            }
            file.put("base64", Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP));
        }
        return file;
    }

    private String getFileName(Uri uri) {
        String name = null;
        try (Cursor cursor = getContext().getContentResolver().query(
            uri,
            new String[] { OpenableColumns.DISPLAY_NAME },
            null,
            null,
            null
        )) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (nameIndex >= 0) name = cursor.getString(nameIndex);
            }
        } catch (RuntimeException error) {
            android.util.Log.w("ShareReceiver", "Could not read shared file name", error);
        }
        if (name == null || name.trim().isEmpty()) {
            name = uri.getLastPathSegment();
        }
        return name == null || name.trim().isEmpty() ? "shared-file" : name;
    }
}
