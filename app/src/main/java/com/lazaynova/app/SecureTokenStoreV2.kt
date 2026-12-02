package com.lazaynova.app

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

// V2: Encrypted - use this for new installs, old file kept as backup
class SecureTokenStoreV2(context: Context) {
    private val masterKey = MasterKey.Builder(context)
        .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
        .build()
    private val prefs: SharedPreferences = EncryptedSharedPreferences.create(
        context,
        "lazaynova_encrypted_prefs",
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
    )
    fun saveToken(token: String) { prefs.edit().putString("jwt", token).apply() }
    fun getToken(): String? = prefs.getString("jwt", null)
    fun clear() { prefs.edit().clear().apply() }
}
