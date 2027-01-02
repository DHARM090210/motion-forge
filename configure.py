"""Set the two account allowlist digests in the server function bundle. Never enter a password here."""
import hashlib, pathlib
def digest(prompt):
    email=input(prompt).strip().lower()
    if len(email.split('@'))!=2 or ' ' in email or '.' not in email.split('@')[1]:raise ValueError("Use an email address")
    return hashlib.sha256(email.encode()).hexdigest()
owner=digest('Netlify team owner email: ')
login=digest('Motion Forge login email: ')
target=pathlib.Path(__file__).resolve().parent/'netlify/lib/account.mjs'
target.parent.mkdir(parents=True,exist_ok=True)
target.write_text(f"export const ownerDigest='{owner}', loginDigest='{login}'\n")
