package com.coreflow360.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.regex.Pattern;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "QualityLocalStore")
public class QualityLocalStorePlugin extends Plugin {
    private static final Pattern SCOPE = Pattern.compile("[a-f0-9]{64}");
    private static final Pattern UUID = Pattern.compile("[0-9a-fA-F-]{36}");
    private static final String KEY_ALIAS = "qnexus.mobile.sqlite.v1";
    private QueueDatabase database;

    @Override
    public void load() {
        database = new QueueDatabase(getContext());
    }

    @PluginMethod
    public synchronized void list(PluginCall call) {
        String scope = call.getString("scope");
        if (scope == null || !SCOPE.matcher(scope).matches()) {
            call.reject("Invalid partition");
            return;
        }
        try (Cursor cursor = database.getReadableDatabase().query("queue",
                new String[]{"id", "revision", "protected_row", "nonce"}, "scope=?", new String[]{scope},
                null, null, "id")) {
            JSArray rows = new JSArray();
            while (cursor.moveToNext()) {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, cursor.getBlob(3)));
                cipher.updateAAD(binding(scope, cursor.getString(0), cursor.getInt(1)));
                String row = new String(cipher.doFinal(cursor.getBlob(2)), StandardCharsets.UTF_8);
                rows.put(new JSObject(row));
            }
            call.resolve(new JSObject().put("rows", rows));
        } catch (Exception error) {
            call.reject("Queue cannot be read");
        }
    }

    @PluginMethod
    public synchronized void save(PluginCall call) {
        JSObject row = call.getObject("row");
        Integer expected = call.getInt("expected");
        if (row == null) {
            call.reject("Invalid record");
            return;
        }
        String scope = row.optString("scope");
        String id = row.optString("id");
        int revision = row.optInt("revision", -1);
        if (!SCOPE.matcher(scope).matches() || !UUID.matcher(id).matches() || revision < 0
                || revision != (expected == null ? 0 : expected + 1)
                || row.optString("ciphertext").length() > 160000
                || row.optString("ciphertext").isEmpty() || row.optString("iv").length() > 32) {
            call.reject("Invalid record");
            return;
        }

        try {
            if (Base64.decode(row.optString("iv"), Base64.DEFAULT).length != 12) {
                call.reject("Invalid nonce");
                return;
            }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key());
            cipher.updateAAD(binding(scope, id, revision));
            byte[] encrypted = cipher.doFinal(row.toString().getBytes(StandardCharsets.UTF_8));
            SQLiteDatabase db = database.getWritableDatabase();
            db.beginTransaction();
            boolean saved;
            try {
                ContentValues values = new ContentValues();
                values.put("revision", revision);
                values.put("protected_row", encrypted);
                values.put("nonce", cipher.getIV());
                if (expected == null) {
                    values.put("scope", scope);
                    values.put("id", id);
                    saved = db.insertWithOnConflict("queue", null, values, SQLiteDatabase.CONFLICT_IGNORE) >= 0;
                } else {
                    saved = db.update("queue", values, "scope=? AND id=? AND revision=?",
                        new String[]{scope, id, expected.toString()}) == 1;
                }
                db.setTransactionSuccessful();
            } finally {
                db.endTransaction();
            }
            call.resolve(new JSObject().put("saved", saved));
        } catch (Exception error) {
            call.reject("Queue cannot be written");
        }
    }

    private static byte[] binding(String scope, String id, int revision) {
        return (scope + "/" + id + "/" + revision).getBytes(StandardCharsets.UTF_8);
    }

    private static SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(KEY_ALIAS)) return (SecretKey) store.getKey(KEY_ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build());
        return generator.generateKey();
    }

    private static class QueueDatabase extends SQLiteOpenHelper {
        QueueDatabase(Context context) {
            super(context, "qnexus-mobile-vault.db", null, 1);
        }

        @Override
        public void onCreate(SQLiteDatabase db) {
            db.execSQL("CREATE TABLE queue (scope TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL,"
                + " protected_row BLOB NOT NULL, nonce BLOB NOT NULL, PRIMARY KEY(scope,id))");
        }

        @Override
        public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
            throw new IllegalStateException("No migration for local queue version");
        }
    }
}
