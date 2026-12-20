"""Makes Ensemble's answers, data/answers.json, from descaps-words (the word lists shared with Pigment).

The answers of each language and length are its common words with no flag (no proper noun, plural, feminine form or
conjugated verb), minus a few rude words; the French 5-letter answers stay Quatuor's. The words accepted as guesses
are descaps-words' own lists, copied into public/dict/ by scripts/build-ui.mjs.
Flags of the .f.txt files: 1 feminine, 2 plural, 4 conjugated, 8 proper noun.
Only run it when the answers must change: changing them changes the daily challenges.
Usage: python3 -I scripts/answers.py (after npm install)
"""
import json, pathlib
ens = pathlib.Path(__file__).resolve().parents[1]
dic = ens / 'node_modules/descaps-words/dict'
LENS = range(4, 9)
COUNT = {'fr': {4: 500}, 'en': {4: 700}}
DEFAULT = {'fr': 1200, 'en': 1500}
BAD = set('''BITCH WHORE PUSSY DILDO PENIS TITTY BOOBS HORNY SPERM SEMEN NIGGA SLUTS TWATS DICKS COCKS FUCKS SHITS SHITE CUNTS PRICK BOOBY BONER PORNO ARSES KIKES DYKES HOMOS QUEER NAZIS BUTTS PUBES TURDS PISSY VULVA LABIA WANKS KINKY BUSTY THONG DICKY PUBIC JIHAD PUKED RAPED KRAUT
SHIT FUCK CUNT DICK COCK TITS PISS SLUT TWAT PORN RAPE ANUS BUTT BOOB HOMO DYKE KIKE NAZI CRAP DAMN HELL ARSE
BITCHES BASTARD BASTARDS FUCKING FUCKED FUCKER SHITTY ASSHOLE ASSHOLES BULLSHIT WHORES HOOKER HOOKERS NIGGER NIGGERS FAGGOT FAGGOTS RETARD RETARDED BITCHY BONERS ORGASM ORGASMS RAPIST RAPISTS VAGINA PENISES ERECTION MASTURBATE PERVERT PERVERTS SCREWED HORNIER
CONNARD CONNASSE SALOPE SALOPES PUTAIN PUTE PUTES MERDE MERDES ENCULE ENCULER BITE BITES CHATTE COUILLE COUILLES NIQUER BRANLER BAISER NEGRE NEGRES PEDE PEDES PEDALE GOUINE CUL CONNE CONNES'''.split())

def load(lang, n):
    w = (dic / f'{lang}-{n}.txt').read_text().strip()
    f = (dic / f'{lang}-{n}.f.txt').read_text().strip()
    W = [w[i:i + n] for i in range(0, len(w), n)]
    return W, [ord(c) - 48 for c in f]

allw = {l: {n: load(l, n) for n in range(3, 9) if (dic / f'{l}-{n}.txt').exists()} for l in ('fr', 'en')}
quat = (ens / 'data/quatuor-fr-5.txt').read_text().strip()

def en_inflected(x, B):
    if x.endswith('IED') and x[:-3] + 'Y' in B: return True
    if x.endswith('IES') and x[:-3] + 'Y' in B: return True
    if x.endswith('ED') and (x[:-1] in B or x[:-2] in B or x[:-3] in B): return True
    if x.endswith('ES') and (x[:-2] in B or x[:-1] in B): return True
    if x.endswith('ING') and (x[:-3] in B or x[:-3] + 'E' in B or x[:-4] in B): return True
    if x.endswith('S') and not x.endswith('SS') and x[:-1] in B: return True
    return False

out = {}
for lang in ('fr', 'en'):
    B = set()
    for n, (W, _) in allw[lang].items(): B |= set(W)
    out[lang] = {}
    for n in LENS:
        if lang == 'fr' and n == 5:
            out[lang][n] = quat; continue
        W, F = allw[lang][n]
        k = COUNT[lang].get(n, DEFAULT[lang])
        ans = [x for x, f in zip(W, F) if f == 0 and x not in BAD and not (lang == 'en' and en_inflected(x, B))][:k]
        out[lang][n] = ''.join(ans)
        print(lang, n, len(ans), ans[:12], ans[-8:])
(ens / 'data/answers.json').write_text(json.dumps(out), encoding='utf-8')
print('answers.json', len(json.dumps(out)))
