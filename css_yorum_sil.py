import glob
import re

for path in glob.glob("css/*.css"):
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()

    # Tüm /* ... */ yorumlarını sil
    cleaned = re.sub(r'/\*[\s\S]*?\*/', '', content)
    # Silinen yorumlardan kalan fazla boş satırları toparla
    cleaned = re.sub(r'\n{3,}', '\n\n', cleaned).strip() + '\n'

    with open(path, "w", encoding="utf-8") as f:
        f.write(cleaned)

    print(f"Temizlendi: {path}")