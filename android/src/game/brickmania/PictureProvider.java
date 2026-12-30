package game.brickmania;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.io.FileNotFoundException;

/** Lends the one result picture to the app it is shared with, and nothing else. */
public class PictureProvider extends ContentProvider {
  static final String NAME = "brickmania.png";

  private File file() { return new File(getContext().getCacheDir(), NAME); }

  @Override
  public boolean onCreate() { return true; }

  @Override
  public String getType(Uri uri) { return "image/png"; }

  @Override
  public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
    return ParcelFileDescriptor.open(file(), ParcelFileDescriptor.MODE_READ_ONLY);
  }

  @Override
  public Cursor query(Uri uri, String[] columns, String where, String[] args, String order) {
    MatrixCursor c = new MatrixCursor(new String[] { "_display_name", "_size" });
    c.addRow(new Object[] { NAME, file().length() });
    return c;
  }

  @Override
  public Uri insert(Uri uri, ContentValues values) { return null; }

  @Override
  public int delete(Uri uri, String where, String[] args) { return 0; }

  @Override
  public int update(Uri uri, ContentValues values, String where, String[] args) { return 0; }
}
