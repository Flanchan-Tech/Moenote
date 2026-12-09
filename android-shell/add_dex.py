from pathlib import Path
import sys
import zipfile

apk = Path(sys.argv[1])
dex = Path(sys.argv[2])
with zipfile.ZipFile(apk, "a", zipfile.ZIP_DEFLATED) as archive:
    archive.write(dex, "classes.dex")
print(f"added {dex} to {apk}")
