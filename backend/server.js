
const express = require("express");
const cors = require("cors");
const path = require("path");
const crypto = require("crypto");
const db = require("./database");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..")));

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";

const sessions = new Map();
const SESSION_DURATION = 8 * 60 * 60 * 1000;

function requireAuth(req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ")
        ? header.slice(7)
        : "";

    const session = sessions.get(token);

    if (!session || session.expiresAt < Date.now()) {
        if (token) sessions.delete(token);

        return res.status(401).json({
            success: false,
            message: "Please login again."
        });
    }

    next();
}

function getTokenNumber(token) {
    const match = String(token || "").match(/(\d+)$/);
    return match ? Number(match[1]) : 0;
}

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "index.html"));
});

// ADMIN LOGIN
app.post("/api/login", (req, res) => {
    const { username, password } = req.body || {};

    if (
        username !== ADMIN_USERNAME ||
        password !== ADMIN_PASSWORD
    ) {
        return res.status(401).json({
            success: false,
            message: "Invalid username or password."
        });
    }

    const token = crypto.randomBytes(32).toString("hex");

    sessions.set(token, {
        expiresAt: Date.now() + SESSION_DURATION
    });

    res.json({
        success: true,
        message: "Login successful.",
        token
    });
});

// ADMIN LOGOUT
app.post("/api/logout", (req, res) => {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ")
        ? header.slice(7)
        : "";

    if (token) sessions.delete(token);

    res.json({
        success: true,
        message: "Logged out successfully."
    });
});

// PUBLIC PATIENT STATUS PORTAL
app.post("/api/patient-status", (req, res) => {
    const name = String(req.body?.name || "").trim().toLowerCase();
    const phone = String(req.body?.phone || "").trim();

    if (!name || !phone) {
        return res.status(400).json({
            success: false,
            message: "Please enter your name and phone number."
        });
    }

    const patient = db.prepare(`
        SELECT * FROM patients
        WHERE LOWER(TRIM(name)) = ?
        AND TRIM(phone) = ?
        LIMIT 1
    `).get(name, phone);

    if (!patient) {
        return res.status(404).json({
            success: false,
            message: "Patient record not found."
        });
    }

    const doctor = patient.doctorId
        ? db.prepare("SELECT name FROM doctors WHERE id = ?")
            .get(patient.doctorId)
        : null;

    const waitingPatients = db.prepare(`
        SELECT token FROM patients
        WHERE status = 'Waiting'
    `).all();

    const patientsAhead = waitingPatients.filter(p =>
        getTokenNumber(p.token) < getTokenNumber(patient.token)
    ).length;

    const queuePosition = patient.status === "Waiting"
        ? patientsAhead + 1
        : patient.status === "In Progress"
            ? 0
            : null;

    res.json({
        success: true,
        patient: {
            token: patient.token,
            name: patient.name,
            department: patient.department,
            status: patient.status,
            date: patient.date
        },
        doctorName: doctor?.name || "",
        queuePosition,
        patientsAhead,
        estimatedWait: patientsAhead * 10
    });
});

// GET ALL DATA - LOGIN REQUIRED
app.get("/api/data", requireAuth, (req, res) => {
    const patients = db.prepare(
        "SELECT * FROM patients ORDER BY date ASC"
    ).all();

    const doctors = db.prepare(
        "SELECT * FROM doctors"
    ).all();

    const setting = db.prepare(
        "SELECT value FROM settings WHERE key = ?"
    ).get("tokenCounter");

    res.json({
        patients,
        doctors,
        tokenCounter: Number(setting?.value || 0),
        currentPatient:
            patients.find(p => p.status === "In Progress") || null
    });
});

// REGISTER PATIENT
app.post("/api/patients", requireAuth, (req, res) => {
    const { name, phone, department, doctorId } = req.body || {};

    if (!String(name || "").trim() ||
        !String(department || "").trim()) {
        return res.status(400).json({
            success: false,
            message: "Patient name and department are required."
        });
    }

    try {
        const register = db.transaction(() => {
            const setting = db.prepare(
                "SELECT value FROM settings WHERE key = ?"
            ).get("tokenCounter");

            const counter = Number(setting?.value || 0) + 1;

            const patient = {
                id: String(Date.now()),
                token: "H-" + String(counter).padStart(3, "0"),
                name: String(name).trim(),
                phone: String(phone || "").trim(),
                department: String(department).trim(),
                doctorId: String(doctorId || ""),
                status: "Waiting",
                date: new Date().toLocaleString()
            };

            db.prepare(`
                INSERT INTO patients
                (id, token, name, phone, department, doctorId, status, date)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                patient.id,
                patient.token,
                patient.name,
                patient.phone,
                patient.department,
                patient.doctorId,
                patient.status,
                patient.date
            );

            db.prepare(`
                INSERT INTO settings (key, value)
                VALUES (?, ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value
            `).run("tokenCounter", String(counter));

            return patient;
        });

        const patient = register();

        res.status(201).json({
            success: true,
            message: "Patient registered successfully.",
            patient
        });
    } catch (error) {
        console.error("Patient registration error:", error);

        res.status(500).json({
            success: false,
            message: "Patient registration failed."
        });
    }
});

// UPDATE PATIENT
app.put("/api/patients/:id", requireAuth, (req, res) => {
    const patient = db.prepare(
        "SELECT * FROM patients WHERE id = ?"
    ).get(req.params.id);

    if (!patient) {
        return res.status(404).json({
            success: false,
            message: "Patient not found."
        });
    }

    const { status, doctorId, department } = req.body || {};

    try {
        const update = db.transaction(() => {
            if (status === "In Progress") {
                db.prepare(`
                    UPDATE patients
                    SET status = 'Completed'
                    WHERE status = 'In Progress' AND id != ?
                `).run(req.params.id);
            }

            db.prepare(`
                UPDATE patients
                SET status = ?,
                    doctorId = ?,
                    department = ?
                WHERE id = ?
            `).run(
                status ?? patient.status,
                doctorId ?? patient.doctorId,
                department ?? patient.department,
                req.params.id
            );
        });

        update();

        const updatedPatient = db.prepare(
            "SELECT * FROM patients WHERE id = ?"
        ).get(req.params.id);

        res.json({
            success: true,
            message: "Patient updated successfully.",
            patient: updatedPatient
        });
    } catch (error) {
        console.error("Patient update error:", error);

        res.status(500).json({
            success: false,
            message: "Patient update failed."
        });
    }
});

// DELETE PATIENT
app.delete("/api/patients/:id", requireAuth, (req, res) => {
    const result = db.prepare(
        "DELETE FROM patients WHERE id = ?"
    ).run(req.params.id);

    if (!result.changes) {
        return res.status(404).json({
            success: false,
            message: "Patient not found."
        });
    }

    res.json({
        success: true,
        message: "Patient deleted successfully."
    });
});

// ADD DOCTOR
app.post("/api/doctors", requireAuth, (req, res) => {
    const { name, department, room } = req.body || {};

    if (!String(name || "").trim()) {
        return res.status(400).json({
            success: false,
            message: "Doctor name is required."
        });
    }

    const doctor = {
        id: String(Date.now()),
        name: String(name).trim(),
        department: String(department || "").trim(),
        room: String(room || "").trim()
    };

    try {
        db.prepare(`
            INSERT INTO doctors (id, name, department, room)
            VALUES (?, ?, ?, ?)
        `).run(
            doctor.id,
            doctor.name,
            doctor.department,
            doctor.room
        );

        res.status(201).json({
            success: true,
            message: "Doctor added successfully.",
            doctor
        });
    } catch (error) {
        console.error("Doctor registration error:", error);

        res.status(500).json({
            success: false,
            message: "Doctor registration failed."
        });
    }
});

// DELETE DOCTOR
app.delete("/api/doctors/:id", requireAuth, (req, res) => {
    const result = db.prepare(
        "DELETE FROM doctors WHERE id = ?"
    ).run(req.params.id);

    if (!result.changes) {
        return res.status(404).json({
            success: false,
            message: "Doctor not found."
        });
    }

    res.json({
        success: true,
        message: "Doctor deleted successfully."
    });
});

// START SERVER
app.listen(PORT, () => {
    console.log(`Medicare Hospital Backend running on port ${PORT}`);
    console.log("SQLite Database Connected.");
});
