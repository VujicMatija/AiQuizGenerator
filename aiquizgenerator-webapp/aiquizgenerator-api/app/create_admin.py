from getpass import getpass

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.user import Korisnik
from app.security import hash_password


def create_admin() -> None:
    name = input("Ime i prezime administratora: ").strip()
    email = input("Email administratora: ").strip().lower()
    password = getpass("Lozinka administratora: ")
    password_confirmation = getpass("Ponovite lozinku administratora: ")

    if not name:
        raise RuntimeError("Ime administratora ne sme biti prazno.")

    if len(password) < 8:
        raise RuntimeError("Lozinka mora imati najmanje 8 karaktera.")

    if password != password_confirmation:
        raise RuntimeError("Lozinke se ne poklapaju.")

    db = SessionLocal()

    try:
        admin = db.scalar(
            select(Korisnik).where(Korisnik.email == email)
        )

        if admin is None:
            admin = Korisnik(
                ime=name,
                email=email,
                lozinka_hash=hash_password(password),
                uloga="administrator",
                odobren=True,
            )
            db.add(admin)
        else:
            admin.ime = name
            admin.lozinka_hash = hash_password(password)
            admin.uloga = "administrator"
            admin.odobren = True

        db.commit()
        db.refresh(admin)

        print(f"Administrator je spreman. Korisnik ID: {admin.korisnik_id}")
    finally:
        db.close()


if __name__ == "__main__":
    create_admin()