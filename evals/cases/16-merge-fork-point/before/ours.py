def to_row(chapter, kind):
    return {"ata_code": chapter, "kind": kind}


def write_rows(db, rows):
    # Ours: rows now go through one writer that stamps framework fields.
    for row in rows:
        row["create_time"] = "2026-12-03"
    db.insert("rows", rows)