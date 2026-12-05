package com.example.voiceinsights.sync.data

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "synced_files", indices = [Index(value = ["uri", "lastModified", "size"], unique = true), Index("sha256")])
data class SyncedFile(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val uri: String, val name: String, val size: Long, val lastModified: Long,
    val sha256: String? = null,
    /** pending | uploading | synced | duplicate | failed | skipped */
    val status: String = "pending",
    val recordingId: String? = null, val error: String? = null, val attempts: Int = 0, val updatedAt: Long = System.currentTimeMillis(),
)

@Dao
interface SyncDao {
    @Insert(onConflict = OnConflictStrategy.IGNORE) suspend fun insert(f: SyncedFile): Long
    @Update suspend fun update(f: SyncedFile)
    @Query("SELECT * FROM synced_files WHERE status IN ('pending','failed','uploading') ORDER BY lastModified ASC") suspend fun actionable(): List<SyncedFile>
    @Query("SELECT * FROM synced_files WHERE sha256 = :sha AND status IN ('synced','duplicate') LIMIT 1") suspend fun byHash(sha: String): SyncedFile?
    @Query("SELECT * FROM synced_files ORDER BY updatedAt DESC LIMIT 200") fun history(): Flow<List<SyncedFile>>
    @Query("UPDATE synced_files SET status='pending', attempts=0, error=NULL WHERE status='failed'") suspend fun retryFailed()
    @Query("DELETE FROM synced_files") suspend fun clear()
}

@Database(entities = [SyncedFile::class], version = 1, exportSchema = false)
abstract class AppDb : RoomDatabase() {
    abstract fun dao(): SyncDao
    companion object {
        @Volatile private var inst: AppDb? = null
        fun get(c: Context): AppDb = inst ?: synchronized(this) { inst ?: Room.databaseBuilder(c.applicationContext, AppDb::class.java, "sync.db").build().also { inst = it } }
    }
}
