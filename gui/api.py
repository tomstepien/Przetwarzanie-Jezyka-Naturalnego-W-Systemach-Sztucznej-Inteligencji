"""REST API: SVO sentence generator and Kohonen results.

Run: uvicorn api:app --reload --port 8000
"""

import sys
from pathlib import Path
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

GUI_DIR = Path(__file__).resolve().parent
REPO = GUI_DIR.parent
sys.path.insert(0, str(REPO / "part2-syntax"))

import svo_engine as svo

KOHONEN_RESULTS = REPO / "part3-semantics" / "results" / "kohonen.json"
WEB_DIST = GUI_DIR / "dist"

app = FastAPI(title="NLP Spanish")


class Phrase(BaseModel):
    kind: Literal["np", "pronoun"]
    determiner: str = "def"
    noun: str = "niño"
    number: Literal["sg", "pl"] = "sg"
    adjective: Optional[str] = None
    pronoun: str = "yo"
    drop: bool = False


class Predicate(BaseModel):
    verb: str
    tense: str = "presente"
    form: str = "affirmative"
    attach: bool = False


class SentenceRequest(BaseModel):
    subject: Phrase
    predicate: Predicate
    direct_object: Optional[Phrase] = None


def check_phrase(p: Phrase):
    if p.kind == "np":
        if p.noun not in svo.NOUN_MAP:
            raise HTTPException(400, f"Nieznany rzeczownik: {p.noun}")
        if p.determiner not in svo.DET_MAP:
            raise HTTPException(400, f"Nieznany określnik: {p.determiner}")
        if p.adjective and p.adjective not in svo.ADJ_MAP:
            raise HTTPException(400, f"Nieznany przymiotnik: {p.adjective}")
    elif p.pronoun not in svo.PRON_MAP:
        raise HTTPException(400, f"Nieznany zaimek: {p.pronoun}")


def sentence_json(s):
    return {
        "text": svo.sentence_text(s),
        "opening": s.opening,
        "closing": s.closing,
        "groups": [{"role": role, "tokens": tokens} for role, tokens in s.groups],
        "notes": s.notes,
    }


@app.get("/api/lexicon")
def lexicon():
    return {
        "nouns": [{"value": n.sg, "gloss": n.gloss, "gender": n.gender, "person": "p" in n.flags,
                   "uncountable": "n" in n.flags} for n in sorted(svo.NOUNS, key=lambda n: svo.sort_key(n.sg))],
        "adjectives": [{"value": a.m, "gloss": a.gloss} for a in sorted(svo.ADJECTIVES, key=lambda a: svo.sort_key(a.m))],
        "determiners": [{"value": d.key, "label": d.desc, "forms": d.forms} for d in svo.DETERMINERS],
        "pronouns": [{"value": z.id, "form": z.form, "gloss": z.gloss, "person": z.person,
                      "obj": z.obj, "obj_gloss": z.obj_gloss} for z in svo.PRONOUNS],
        "verbs": [{"value": v.inf, "gloss": v.gloss, "types": v.types, "irregular": v.irregular,
                   "reflexive": v.reflexive} for v in sorted(svo.VERBS, key=lambda v: svo.sort_key(v.inf))],
        "tenses": [{"value": k, "label": v} for k, v in svo.TENSES.items()],
        "forms": [{"value": k, "label": v} for k, v in svo.SENTENCE_FORMS.items()],
        "imperative_persons": svo.IMPERATIVE_PERSONS,
        "verb_types": svo.VERB_TYPES,
    }


@app.get("/api/determiners")
def determiners(role: Literal["S", "O"], number: Literal["sg", "pl"], noun: str):
    if noun not in svo.NOUN_MAP:
        raise HTTPException(400, f"Nieznany rzeczownik: {noun}")
    return {"allowed": svo.allowed_determiners(role, number, noun)}


@app.post("/api/sentence")
def sentence(req: SentenceRequest):
    if req.predicate.verb not in svo.VERB_MAP:
        raise HTTPException(400, f"Nieznany czasownik: {req.predicate.verb}")
    if req.predicate.tense not in svo.TENSES or req.predicate.form not in svo.SENTENCE_FORMS:
        raise HTTPException(400, "Nieznany czas lub forma zdania")
    check_phrase(req.subject)
    if req.direct_object:
        check_phrase(req.direct_object)
    try:
        s = svo.build_sentence(req.subject.model_dump(), req.predicate.model_dump(),
                               req.direct_object.model_dump() if req.direct_object else None)
    except ValueError as e:
        raise HTTPException(422, str(e))
    return sentence_json(s)


@app.get("/api/random")
def random_sentence():
    vtype, subject, predicate, direct_object = svo.random_sentence()
    for phrase in (subject, direct_object):
        phrase.setdefault("determiner", "def")
        phrase.setdefault("noun", "niño")
        phrase.setdefault("number", "sg")
        phrase.setdefault("adjective", None)
        phrase.setdefault("pronoun", "yo")
        phrase.setdefault("drop", False)
    return {"vtype": vtype, "subject": subject, "predicate": predicate, "direct_object": direct_object}


@app.get("/api/conjugation/{verb}")
def conjugation(verb: str):
    if verb not in svo.VERB_MAP:
        raise HTTPException(404, f"Nieznany czasownik: {verb}")
    return svo.conjugation(svo.VERB_MAP[verb])


@app.get("/api/kohonen")
def kohonen():
    if not KOHONEN_RESULTS.exists():
        raise HTTPException(404, "Brak part3-semantics/results/kohonen.json — uruchom part3-semantics/semantic_analysis_kohonen.ipynb")
    return FileResponse(KOHONEN_RESULTS, media_type="application/json")


if WEB_DIST.exists():
    app.mount("/", StaticFiles(directory=WEB_DIST, html=True), name="web")
