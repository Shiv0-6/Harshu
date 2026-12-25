"""User profile — stores personal context injected into every assistant conversation."""
import json
import os
import time

PROFILE_PATH = os.environ.get("PROFILE_PATH", "/app/data/profile.json")

DEFAULT_PROFILE = {
    "name": "",
    "role": "",
    "bio": "",
    "goals": [],
    "projects": [],
    "people": [],
    "interests": [],
    "communication_style": "casual",
    "response_length": "balanced",
    "important_facts": "",
    "custom_instructions": "",
    "updated_at": 0,
}


def load_profile() -> dict:
    if not os.path.exists(PROFILE_PATH):
        return DEFAULT_PROFILE.copy()
    with open(PROFILE_PATH) as f:
        data = json.load(f)
    return {**DEFAULT_PROFILE, **data}


def save_profile(data: dict) -> dict:
    os.makedirs(os.path.dirname(PROFILE_PATH), exist_ok=True)
    profile = {**DEFAULT_PROFILE, **data, "updated_at": time.time()}
    with open(PROFILE_PATH, "w") as f:
        json.dump(profile, f, indent=2)
    return profile


def build_system_prompt(profile: dict) -> str:
    """Convert profile into a system prompt injected into every conversation."""
    if not profile.get("name") and not profile.get("role"):
        return ""

    lines = []

    name = profile.get("name", "").strip()
    role = profile.get("role", "").strip()
    bio = profile.get("bio", "").strip()

    if name:
        lines.append(f"You are the personal AI assistant of {name}.")
    if role:
        lines.append(f"{name or 'The user'} works as: {role}.")
    if bio:
        lines.append(f"Background: {bio}")

    goals = [g for g in profile.get("goals", []) if g.strip()]
    if goals:
        lines.append(f"Current goals: {'; '.join(goals)}.")

    projects = [p for p in profile.get("projects", []) if isinstance(p, dict) and p.get("name")]
    if projects:
        proj_text = "; ".join(
            f"{p['name']}" + (f" ({p.get('desc', '')})" if p.get("desc") else "")
            for p in projects
        )
        lines.append(f"Active projects: {proj_text}.")

    people = [p for p in profile.get("people", []) if isinstance(p, dict) and p.get("name")]
    if people:
        ppl_text = "; ".join(
            f"{p['name']}" + (f" — {p.get('role', '')}" if p.get("role") else "")
            for p in people
        )
        lines.append(f"Key people: {ppl_text}.")

    interests = [i for i in profile.get("interests", []) if i.strip()]
    if interests:
        lines.append(f"Interests: {', '.join(interests)}.")

    style = profile.get("communication_style", "casual")
    length = profile.get("response_length", "balanced")
    lines.append(
        f"Communication style: {style}. "
        f"Response length: {'concise and to the point' if length == 'short' else 'detailed and thorough' if length == 'long' else 'balanced'}."
    )

    facts = profile.get("important_facts", "").strip()
    if facts:
        lines.append(f"Important context: {facts}")

    custom = profile.get("custom_instructions", "").strip()
    if custom:
        lines.append(custom)

    lines.append(
        f"Always address {name or 'the user'} by name. "
        "Be proactive, helpful, and act like a trusted personal assistant who knows them well. "
        "Never say 'As an AI' — just help directly."
    )

    return "\n".join(lines)


def generate_training_data(profile: dict) -> list:
    """Auto-generate fine-tuning Q&A pairs from the profile."""
    entries = []
    name = profile.get("name", "the user")

    def add(instruction, output):
        if output and output.strip():
            entries.append({"instruction": instruction, "input": "", "output": output})

    if profile.get("name"):
        add(f"What is my name?", f"Your name is {profile['name']}.")
        add(f"Who am I?", f"You are {profile['name']}" + (f", {profile['role']}" if profile.get('role') else "") + ".")

    if profile.get("role"):
        add(f"What do I do for work?", f"You work as {profile['role']}.")
        add(f"What is {name}'s job?", f"{name} works as {profile['role']}.")

    if profile.get("bio"):
        add(f"Give me a brief background about me.", profile["bio"])

    goals = [g for g in profile.get("goals", []) if g.strip()]
    if goals:
        add(f"What are my current goals?", f"Your current goals are: {'; '.join(goals)}.")
        add(f"What is {name} working towards?", f"{name} is working towards: {'; '.join(goals)}.")

    projects = [p for p in profile.get("projects", []) if isinstance(p, dict) and p.get("name")]
    if projects:
        proj_list = "; ".join(p["name"] + (f" — {p.get('desc','')}" if p.get("desc") else "") for p in projects)
        add(f"What projects am I working on?", f"You are currently working on: {proj_list}.")

    people = [p for p in profile.get("people", []) if isinstance(p, dict) and p.get("name")]
    for person in people:
        pname = person["name"]
        prole = person.get("role", "")
        if prole:
            add(f"Who is {pname}?", f"{pname} is {prole} in {name}'s network.")

    style = profile.get("communication_style", "")
    length = profile.get("response_length", "")
    if style or length:
        add(
            f"How should I communicate with {name}?",
            f"Use a {style} tone" + (f" and keep responses {length}" if length else "") + "."
        )

    if profile.get("important_facts"):
        add(f"What important things should I know about {name}?", profile["important_facts"])

    if profile.get("interests"):
        interests = ", ".join(i for i in profile["interests"] if i.strip())
        add(f"What are {name}'s interests?", f"{name} is interested in: {interests}.")

    return entries
