use super::{clean, sql};
use rusqlite::{params, Transaction};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

#[derive(Deserialize, Serialize, Clone)]
pub struct Floor {
    name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    korean: Option<String>,
    tiles: Vec<i64>,
    turns: Vec<u8>,
}
#[derive(Deserialize)]
pub struct Addition {
    slot: u32,
    name: String,
    theme: u8,
    korean: Option<String>,
}

fn adjacent(j: usize) -> impl Iterator<Item = usize> {
    [
        j.checked_sub(12),
        (j < 132).then_some(j + 12),
        j.checked_sub(1).filter(|_| !j.is_multiple_of(12)),
        (j % 12 != 11).then_some(j + 1),
    ]
    .into_iter()
    .flatten()
}
fn flood(m: &[i64], start: usize) -> HashSet<usize> {
    let mut seen = HashSet::from([start]);
    let mut stack = vec![start];
    while let Some(j) = stack.pop() {
        for k in adjacent(j) {
            if m[k] == m[start] && seen.insert(k) {
                stack.push(k)
            }
        }
    }
    seen
}
fn valid(floors: &[Floor], mut available: HashSet<i64>) -> bool {
    if floors.is_empty() {
        return false;
    }
    for (index, f) in floors.iter().enumerate() {
        let m = &f.tiles;
        if clean(&f.name).is_err()
            || f.korean
                .as_ref()
                .is_some_and(|v| !v.is_empty() && clean(v).is_err())
            || m.len() != 144
            || m[4] != -1
            || f.turns.len() != 144
            || f.turns.iter().any(|t| *t > 3)
            || m.iter().any(|v| *v < -17)
            || m.contains(&14) != (index == 0)
        {
            return false;
        }
        let hall = flood(m, 4);
        for station in [16, 17] {
            let mut found = m.iter().enumerate().filter(|(_, v)| **v == station);
            if !found
                .next()
                .is_some_and(|(j, _)| adjacent(j).any(|k| hall.contains(&k)))
                || found.next().is_some()
            {
                return false;
            }
        }
        for &v in m
            .iter()
            .filter(|&&v| v >= 0 && v != 16 && v != 17)
            .collect::<HashSet<_>>()
        {
            if !matches!(v, 12..=14) && !available.remove(&v) {
                return false;
            }
            let cells = flood(m, m.iter().position(|x| *x == v).unwrap());
            if v != 14 {
                let entrances: Vec<_> = cells
                    .iter()
                    .flat_map(|&j| {
                        adjacent(j).filter(|k| hall.contains(k)).map(move |k| {
                            (
                                k,
                                k as i32 - j as i32,
                                (k % 12 + j % 12) as i32,
                                (k / 12 + j / 12) as i32,
                            )
                        })
                    })
                    .collect();
                if !entrances.iter().any(|(a, d, x, y)| {
                    entrances.iter().any(|(b, e, u, v)| {
                        a != b && d != e && (x - u).pow(2) + (y - v).pow(2) >= 10
                    })
                }) {
                    return false;
                }
            }
            if cells.len() < 4
                || cells.len() != m.iter().filter(|x| **x == v).count()
                || !cells
                    .iter()
                    .any(|j| adjacent(*j).any(|k| hall.contains(&k)))
            {
                return false;
            }
        }
    }
    true
}
pub fn save(
    tx: &Transaction,
    revision: i64,
    floors: Vec<Floor>,
    additions: Vec<Addition>,
    edits: Vec<Addition>,
) -> Result<(), &'static str> {
    for a in edits {
        if a.theme > 19 || tx.execute("UPDATE OR IGNORE department SET name=?1,theme=?2%8,family=?2/8,korean=?3 WHERE id=(SELECT team FROM placement WHERE slot=?4)",params![clean(&a.name)?,a.theme,a.korean.as_deref().map(clean).transpose()?,a.slot]).map_err(sql)? != 1 {
            return Err("duplicate");
        }
    }
    for a in additions {
        if a.theme > 19
            || !floors
                .iter()
                .any(|f| f.tiles.contains(&(20 + a.slot as i64)))
        {
            return Err("invalid");
        }
        if tx
            .execute(
                "INSERT OR IGNORE INTO department(name,theme,family,korean) VALUES(?1,?2%8,?2/8,?3)",
                params![clean(&a.name)?, a.theme,a.korean.as_deref().map(clean).transpose()?],
            )
            .map_err(sql)?
            == 0
        {
            return Err("duplicate");
        }
        if tx
            .execute(
                "INSERT OR IGNORE INTO placement(team,slot) VALUES(?,?)",
                params![tx.last_insert_rowid(), a.slot],
            )
            .map_err(sql)?
            == 0
        {
            return Err("duplicate");
        }
    }
    let mut query = tx.prepare("SELECT slot+20 FROM placement").map_err(sql)?;
    let available = query
        .query_map([], |r| r.get(0))
        .map_err(sql)?
        .collect::<Result<HashSet<i64>, _>>()
        .map_err(sql)?;
    if !valid(&floors, available) {
        return Err("layout");
    }
    let json = serde_json::to_string(&floors).map_err(|_| "storage")?;
    if tx
        .execute(
            "UPDATE floor_plan SET floors=?,revision=revision+1 WHERE revision=?",
            params![json, revision],
        )
        .map_err(sql)?
        != 1
    {
        return Err("stale");
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validate_layout() {
        let mut f = Floor {
            name: "1F".into(),
            korean: None,
            tiles: vec![-1; 144],
            turns: vec![0; 144],
        };
        f.tiles[112] = 16;
        f.tiles[113] = 17;
        for j in [130, 131, 142, 143] {
            f.tiles[j] = 14
        }
        assert!(valid(&[f.clone()], HashSet::new()));
        for (j, k) in [(4, -2), (112, -1), (114, 16), (130, -1), (5, 14), (6, 20)] {
            let mut bad = f.clone();
            bad.tiles[j] = k;
            assert!(!valid(&[bad], HashSet::new()));
        }
    }
}
