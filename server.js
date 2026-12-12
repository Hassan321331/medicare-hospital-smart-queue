
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json());

const dataFile = path.join(__dirname, "data.json");

let data = {
    patients: [],
    doctors: [],
    tokenCounter: 0
};

if (fs.existsSync(dataFile)) {
    try {
        data = JSON.parse(fs.readFileSync(dataFile, "utf8"));
    } catch (error) {
        console.log("Could not load data file.");
    }
}

function saveData() {
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

app.use(express.static(path.join(__dirname, "..")));

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "index.html"));
});

app.get("/api/data", (req, res) => {
    res.json({
        patients: data.patients,
        doctors: data.doctors,
        tokenCounter: data.tokenCounter,
        currentPatient:
            data.patients.find(p => p.status === "In Progress") || null
    });
});

app.post("/api/patients", (req, res) => {
    const { name, phone, department, doctorId } = req.body;

    if (!name || !department) {
        return res.status(400).json({
            message: "Patient name and department required"
        });
    }

    data.tokenCounter++;

    const patient = {
        id: Date.now().toString(),
        token: "H-" + String(data.tokenCounter).padStart(3, "0"),
        name,
        phone: phone || "",
        department,
        doctorId: doctorId || "",
        status: "Waiting",
        date: new Date().toLocaleString()
    };

    data.patients.push(patient);
    saveData();
    res.status(201).json(patient);
});

app.put("/api/patients/:id", (req, res) => {
    const patient = data.patients.find(p => p.id === req.params.id);

    if (!patient) {
        return res.status(404).json({ message: "Patient not found" });
    }

    if (req.body.status === "In Progress") {
        data.patients.forEach(p => {
            if (p.status === "In Progress") {
                p.status = "Completed";
            }
        });
    }

    Object.assign(patient, req.body);
    saveData();
    res.json(patient);
});

app.delete("/api/patients/:id", (req, res) => {
    data.patients = data.patients.filter(p => p.id !== req.params.id);
    saveData();
    res.json({ message: "Patient deleted" });
});

app.post("/api/doctors", (req, res) => {
    const { name, department, room } = req.body;

    if (!name || !department || !room) {
        return res.status(400).json({
            message: "All doctor details required"
        });
    }

    const doctor = {
        id: Date.now().toString(),
        name,
        department,
        room
    };

    data.doctors.push(doctor);
    saveData();
    res.status(201).json(doctor);
});

app.delete("/api/doctors/:id", (req, res) => {
    data.doctors = data.doctors.filter(d => d.id !== req.params.id);
    saveData();
    res.json({ message: "Doctor deleted" });
});

const PORT = 5000;

app.listen(PORT, () => {
    console.log(`Smart Queue Backend running on port ${PORT}`);
});
