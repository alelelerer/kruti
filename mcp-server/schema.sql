CREATE TABLE IF NOT EXISTS points (
    id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, address TEXT NOT NULL,
    lat REAL NOT NULL, lon REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS rates (
    kind TEXT PRIMARY KEY, title TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>0)
);
CREATE TABLE IF NOT EXISTS vehicles (
    id INTEGER PRIMARY KEY, kind TEXT NOT NULL REFERENCES rates(kind),
    point INTEGER NOT NULL REFERENCES points(id),
    state TEXT NOT NULL DEFAULT 'ok' CHECK(state IN ('ok','broken','repair')),
    issue TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS rentals (
    id INTEGER PRIMARY KEY, vehicle INTEGER NOT NULL REFERENCES vehicles(id),
    customer TEXT NOT NULL CHECK(length(customer) BETWEEN 1 AND 80),
    started INTEGER NOT NULL, minutes INTEGER NOT NULL CHECK(minutes BETWEEN 1 AND 1440),
    price INTEGER NOT NULL CHECK(price>0), ended INTEGER, total INTEGER,
    CHECK((ended IS NULL AND total IS NULL) OR
          (ended IS NOT NULL AND ended>=started AND total IS NOT NULL AND total>0))
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active ON rentals(vehicle) WHERE ended IS NULL;
CREATE VIEW IF NOT EXISTS fleet AS
 SELECT v.*, r.title, r.price, p.name AS station, a.id AS rental,
        (v.state='ok' AND a.id IS NULL) AS available
 FROM vehicles v JOIN rates r USING(kind) JOIN points p ON v.point=p.id
 LEFT JOIN rentals a ON a.vehicle=v.id AND a.ended IS NULL;
INSERT OR IGNORE INTO points VALUES
 (1,'Набережная','Иртышская набережная, 9',54.965,73.375),
 (2,'Парк Победы','Суворова, 1',54.967,73.337),
 (3,'Зелёный остров','Старозагородная роща, 8',55.008,73.335);
INSERT OR IGNORE INTO rates VALUES ('bike','Велосипед',4),('scooter','Самокат',6);
INSERT OR IGNORE INTO vehicles(id,kind,point) VALUES
 (101,'bike',1),(102,'bike',1),(103,'bike',1),(104,'scooter',1),(105,'scooter',1),
 (201,'bike',2),(202,'bike',2),(203,'scooter',2),(204,'scooter',2),
 (301,'bike',3),(302,'bike',3),(303,'scooter',3);
