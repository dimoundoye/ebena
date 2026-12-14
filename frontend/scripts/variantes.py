"""Variantes réduites des grandes images du site, pour les srcset (lib/images.js).

Chaque variante est écrite à côté de son original : public/images/leaders/mathydy.webp donne
mathydy-480.webp, mathydy-160.webp… Le navigateur choisit la plus légère qui reste nette à l'écran
(un écran Retina ou un téléphone prend toujours l'original s'il le faut).

À relancer quand une de ces images change (après un nouveau rendu des pavillons dans Blender, par
exemple), depuis le dossier frontend :
  python scripts/variantes.py
Demande Pillow (pip install pillow).
"""

from pathlib import Path

from PIL import Image

IMAGES = Path(__file__).resolve().parent.parent / 'public' / 'images'

# Motif de fichiers -> largeurs des variantes (les mêmes que dans lib/images.js)
VARIANTES = {
    'leaders/*.webp': (160, 480),
    'pavillons/*.webp': (600,),
    'cour-royale/*.webp': (600,),
    'parrain-claudy-siar.webp': (480,),
    'logo-ebena.webp': (640,),
}


def is_variant(path):
    return path.stem.rsplit('-', 1)[-1].isdigit()


def main():
    for pattern, widths in VARIANTES.items():
        for source in sorted(IMAGES.glob(pattern)):
            if is_variant(source):
                continue
            image = Image.open(source)
            image.load()
            for width in widths:
                if width >= image.width:
                    continue
                height = round(image.height * width / image.width)
                target = source.with_name(f'{source.stem}-{width}.webp')
                image.resize((width, height), Image.LANCZOS).save(target, 'WEBP', quality=82, method=6)
                print(f'{target.relative_to(IMAGES)} : {target.stat().st_size // 1024} Ko '
                      f'(original {source.stat().st_size // 1024} Ko)')


if __name__ == '__main__':
    main()
