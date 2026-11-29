// Street network, zones and demand for the area around the Bridge of Lions.
// Coordinates are meters from Casa Reina (1 Anderson Circle). +x is east, +y is north.
// The geometry is hand-built from the street layout and is approximate, not surveyed.

export const MPH = 0.44704;

// id: [x, y, control, label]
// control: signal | stop (all-way) | priority (minor legs yield) | gate (bridge gate) | zone | shape
export const NODES = {
  P0: [8, -6, "signal", "Avenida Menendez & King St (bridge foot)"],
  C0: [2, 74, "priority", "Avenida Menendez & Cathedral Pl"],
  M1: [-8, 330, "priority", "Avenida Menendez & Hypolita St"],
  S1: [-150, 700, "signal", "San Marco Ave & Castillo Dr"],
  G1: [-290, 712, "signal", "Castillo Dr & Cordova St (parking garage)"],
  CD: [-270, 86, "stop", "Cathedral Pl & Cordova St"],
  KC: [-268, -14, "signal", "King St & Cordova St"],
  KS: [-560, -24, "signal", "King St & Sevilla St"],
  U1: [-955, -36, "signal", "US-1 & King St"],
  U2: [-955, 770, "signal", "US-1 & Castillo Dr"],
  MS1: [36, -400, "shape", "Avenida Menendez south"],
  BWg: [52, -10, "gate", "Bridge of Lions west gate"],
  BEg: [505, -46, "gate", "Bridge of Lions east gate"],
  I1: [640, -120, "signal", "Anastasia Blvd & Arredondo Ave"],
  I2: [1180, -560, "priority", "Anastasia Blvd & Red Cox Dr"],

  CASA: [-42, 38, "zone", "Casa Reina"],
  GAR: [-330, 760, "zone", "Historic Downtown Parking Facility"],
  FLAG: [-575, 150, "zone", "Flagler College & hotels"],
  DAVIS: [700, 760, "zone", "Davis Shores"],
  LIGHT: [1320, -330, "zone", "Lighthouse area"],
  SMN: [-300, 1650, "zone", "San Marco Ave north (A1A to Vilano)"],
  US1N: [-955, 1650, "zone", "US-1 north"],
  US1S: [-955, -1650, "zone", "US-1 south"],
  KINGW: [-1650, -48, "zone", "King St west"],
  MAR: [110, -1650, "zone", "Marine St south"],
  ISL: [1600, -1150, "zone", "A1A south to St. Augustine Beach"],
};

// [from, to, options]. Two-way unless oneway. shape = intermediate points from -> to.
export const ROADS = [
  ["P0", "BWg", { name: "Bridge of Lions approach", mph: 25, lanes: 1 }],
  ["BWg", "BEg", { name: "Bridge of Lions", mph: 25, lanes: 1, bridge: true }],
  ["BEg", "I1", { name: "Anastasia Blvd", mph: 30, lanes: 1, shape: [[560, -66]] }],
  ["I1", "I2", { name: "Anastasia Blvd (A1A)", mph: 35, lanes: 1, shape: [[880, -300]] }],
  ["I2", "ISL", { name: "Anastasia Blvd (A1A)", mph: 45, lanes: 1, shape: [[1400, -860]] }],
  ["I1", "DAVIS", { name: "Arredondo Ave", mph: 25, lanes: 1, shape: [[670, 120], [690, 420]] }],
  ["I2", "LIGHT", { name: "Red Cox Dr", mph: 25, lanes: 1, shape: [[1250, -420]] }],

  ["P0", "C0", { name: "Avenida Menendez", mph: 25, lanes: 1 }],
  ["C0", "M1", { name: "Avenida Menendez", mph: 25, lanes: 1, shape: [[10, 200]] }],
  ["M1", "S1", { name: "Avenida Menendez / Castillo Dr", mph: 25, lanes: 1, shape: [[-10, 480], [-40, 620], [-90, 690]] }],
  ["S1", "SMN", { name: "San Marco Ave (A1A)", mph: 30, lanes: 1, shape: [[-190, 1000], [-250, 1350]] }],
  ["S1", "G1", { name: "Castillo Dr", mph: 25, lanes: 1 }],
  ["G1", "U2", { name: "Castillo Dr", mph: 30, lanes: 1, shape: [[-600, 735]] }],
  ["G1", "GAR", { name: "Garage entrance", mph: 10, lanes: 2 }],
  ["C0", "CASA", { name: "Anderson Circle", mph: 10, lanes: 1, shape: [[-20, 60]] }],
  ["C0", "CD", { name: "Cathedral Pl", mph: 20, lanes: 1, shape: [[-140, 80]] }],
  ["CD", "G1", { name: "Cordova St", mph: 20, lanes: 1, shape: [[-275, 400], [-282, 640]] }],
  ["KC", "CD", { name: "Cordova St", mph: 20, lanes: 1 }],

  ["P0", "KC", { name: "King St", mph: 25, lanes: 1, shape: [[-95, -8], [-170, -10]] }],
  ["KC", "KS", { name: "King St", mph: 25, lanes: 1, shape: [[-400, -18]] }],
  ["KS", "U1", { name: "King St", mph: 30, lanes: 1, shape: [[-760, -30]] }],
  ["U1", "KINGW", { name: "King St", mph: 30, lanes: 2 }],
  ["KS", "FLAG", { name: "Sevilla St", mph: 15, lanes: 1, shape: [[-565, 80]] }],

  ["US1S", "U1", { name: "US-1 (Ponce de Leon Blvd)", mph: 40, lanes: 2 }],
  ["U1", "U2", { name: "US-1 (Ponce de Leon Blvd)", mph: 40, lanes: 2 }],
  ["U2", "US1N", { name: "US-1 (Ponce de Leon Blvd)", mph: 40, lanes: 2 }],

  ["P0", "MS1", { name: "Avenida Menendez", mph: 25, lanes: 1, shape: [[30, -200]] }],
  ["MS1", "MAR", { name: "Marine St", mph: 25, lanes: 1, shape: [[60, -900], [90, -1300]] }],
];

// Off-map detour over the SR-312 / Mickler-O'Leary bridge. Not drawn as a street.
export const VIRTUAL = [
  { from: "ISL", to: "US1S", time: 420, name: "Detour via SR-312 bridge" },
  { from: "US1S", to: "ISL", time: 420, name: "Detour via SR-312 bridge" },
];

// Signal phases: each phase lists approaches by upstream node, and a green time in seconds.
export const SIGNALS = {
  P0: [{ from: ["KC", "BWg"], g: 36 }, { from: ["C0", "MS1"], g: 24 }],
  KC: [{ from: ["P0", "KS"], g: 36 }, { from: ["CD"], g: 14 }],
  KS: [{ from: ["KC", "U1"], g: 34 }, { from: ["FLAG"], g: 12 }],
  U1: [{ from: ["US1S", "U2"], g: 42 }, { from: ["KS", "KINGW"], g: 32 }],
  U2: [{ from: ["U1", "US1N"], g: 48 }, { from: ["G1"], g: 20 }],
  S1: [{ from: ["M1", "SMN"], g: 36 }, { from: ["G1"], g: 18 }],
  G1: [{ from: ["S1", "U2"], g: 28 }, { from: ["CD", "GAR"], g: 22 }],
  I1: [{ from: ["BEg", "I2"], g: 44 }, { from: ["DAVIS"], g: 14 }],
};

// Priority nodes: approaches (by upstream node) that have the right of way.
export const PRIORITY = {
  C0: ["P0", "M1"],
  M1: ["C0", "S1"],
  I2: ["I1", "ISL"],
};

// Crosswalks: on the road between a and b, at fraction f from a. rate = pedestrians per hour at the busiest hour.
export const CROSSWALKS = [
  { a: "P0", b: "KC", f: 0.36, rate: 240, name: "King St at Charlotte St" },
  { a: "P0", b: "KC", f: 0.64, rate: 420, name: "King St at St. George St" },
  { a: "KC", b: "KS", f: 0.42, rate: 90, name: "King St at Granada St" },
  { a: "P0", b: "C0", f: 0.62, rate: 220, name: "Avenida Menendez at the Plaza" },
  { a: "M1", b: "S1", f: 0.55, rate: 160, name: "Avenida Menendez at the Castillo" },
];

// Calibration factor on mainland-only trips so the baseline (no openings) runs near, not over, capacity.
export const MAINLAND_SCALE = 0.85;

export const DOWNTOWN = new Set(["CASA", "GAR", "FLAG"]);
export const ISLAND = new Set(["ISL", "DAVIS", "LIGHT"]);

// Daily one-way trips for an ordinary weekday. Each pair runs both directions.
// Bridge pairs sum to about 9,200 a direction, close to the ~18,500 vehicles a day
// reported for the bridge (FHWA National Bridge Inventory, 2023).
export const OD = [
  ["ISL", "SMN", 1100], ["ISL", "US1N", 1300], ["ISL", "US1S", 700], ["ISL", "KINGW", 1500],
  ["ISL", "GAR", 1000], ["ISL", "CASA", 120], ["ISL", "FLAG", 800], ["ISL", "MAR", 500],
  ["DAVIS", "SMN", 350], ["DAVIS", "US1N", 300], ["DAVIS", "KINGW", 450], ["DAVIS", "GAR", 150],
  ["DAVIS", "FLAG", 200], ["DAVIS", "MAR", 150], ["DAVIS", "CASA", 40], ["DAVIS", "US1S", 150],
  ["LIGHT", "GAR", 120], ["LIGHT", "SMN", 100], ["LIGHT", "KINGW", 100], ["LIGHT", "US1N", 80],
  ["ISL", "DAVIS", 1200], ["ISL", "LIGHT", 200], ["DAVIS", "LIGHT", 50],

  ["US1N", "US1S", 9000], ["US1N", "KINGW", 1500], ["US1S", "KINGW", 1500],
  ["US1N", "GAR", 600], ["US1S", "GAR", 400], ["KINGW", "GAR", 900], ["KINGW", "SMN", 1100],
  ["KINGW", "MAR", 700], ["KINGW", "FLAG", 600], ["KINGW", "CASA", 90], ["US1N", "FLAG", 300],
  ["US1S", "FLAG", 300], ["US1S", "MAR", 400], ["US1N", "SMN", 800], ["SMN", "MAR", 2200],
  ["SMN", "GAR", 1400], ["SMN", "CASA", 140], ["SMN", "FLAG", 450], ["MAR", "GAR", 550],
  ["MAR", "CASA", 70], ["MAR", "FLAG", 280], ["GAR", "FLAG", 180], ["US1S", "SMN", 600],
  ["US1N", "MAR", 300], ["US1S", "CASA", 50], ["US1N", "CASA", 60],
];

// Share of daily traffic by hour (normalized in code).
export const PROFILE = {
  weekday: [0.8, 0.5, 0.4, 0.4, 0.6, 1.3, 2.8, 5.0, 5.8, 5.5, 5.8, 6.4, 6.8, 6.7, 6.6, 6.8, 7.2, 7.3, 6.4, 5.2, 4.2, 3.3, 2.4, 1.6],
  weekend: [1.2, 0.8, 0.6, 0.4, 0.4, 0.7, 1.4, 2.6, 4.0, 5.4, 6.3, 6.9, 7.2, 7.3, 7.2, 7.1, 6.9, 6.6, 6.2, 5.6, 4.7, 3.8, 2.8, 1.9],
};
export const DAY_FACTOR = { weekday: 1.0, saturday: 1.05, sunday: 0.97 };

// Relative pedestrian activity by hour.
export const PED_PROFILE = [0.1, 0.05, 0.03, 0.02, 0.02, 0.05, 0.15, 0.3, 0.45, 0.65, 0.85, 1.0, 1.0, 1.0, 1.0, 0.98, 0.95, 0.92, 0.9, 0.88, 0.8, 0.6, 0.4, 0.2];

// Vessels per hour that need the bridge raised (sailboats and taller power boats on the ICW).
export const BOAT_PROFILE = [0.08, 0.05, 0.04, 0.04, 0.05, 0.12, 0.35, 0.7, 1.0, 1.2, 1.3, 1.35, 1.35, 1.35, 1.3, 1.25, 1.1, 0.9, 0.6, 0.35, 0.2, 0.15, 0.12, 0.1];

export const SEASONS = {
  lights: { label: "Nights of Lights (late Nov to Jan)", car: 1.0, boat: 1.2, ped: 1.3,
    surge: { from: 17, to: 22, car: 1.3, ped: 2.0 }, egress: { from: 20.5, to: 23, car: 1.25 } },
  migration: { label: "Fall snowbird migration (Oct to Nov)", car: 0.97, boat: 1.9, ped: 1.0 },
  spring: { label: "Spring peak (Mar to Apr)", car: 1.12, boat: 1.7, ped: 1.4 },
  summer: { label: "Summer", car: 1.05, boat: 1.0, ped: 1.2 },
  off: { label: "Off-season (Sep)", car: 0.85, boat: 0.6, ped: 0.7 },
  fireworks: { label: "July 4th fireworks", car: 1.05, boat: 1.4, ped: 1.4,
    surge: { from: 17.5, to: 21.3, car: 1.7, ped: 2.6 }, egress: { from: 21.4, to: 23.3, car: 2.6 } },
};

// Shorelines, north to south. West bank is the mainland seawall; east bank is Anastasia Island.
export const WEST_BANK = [[-90, 1750], [-60, 1300], [-12, 1000], [18, 820], [6, 650], [24, 420], [28, 150], [26, 20], [34, -200], [52, -500], [80, -900], [118, -1300], [150, -1750]];
export const EAST_BANK = [[540, 1750], [580, 1300], [610, 900], [570, 500], [528, 150], [505, -40], [482, -300], [446, -700], [424, -1100], [404, -1750]];
export const SALT_RUN = [[1500, 1750], [1440, 1100], [1400, 500], [1405, 0], [1450, -180], [1520, -140], [1560, 300], [1600, 1000], [1650, 1750]];
export const SAN_SEBASTIAN = [[-1170, 1750], [-1190, 1000], [-1160, 400], [-1200, -200], [-1230, -900], [-1260, -1750]];

// Bridge opening rules.
export const RULES = {
  federal: "Federal rule: on the hour and half hour 7 AM to 6 PM, on demand otherwise",
  hourly: "Hourly only, 7 AM to 6 PM (on demand otherwise)",
  demand: "On demand at any hour",
  none: "Never open (baseline)",
};
