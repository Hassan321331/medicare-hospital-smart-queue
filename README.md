
# Medicare Hospital - Smart Queue Management System

## 1. Project Introduction
The Medicare Hospital Smart Queue Management System is a web-based application designed to manage patient queues in hospitals. It helps hospital administrators organize patient registration, doctor information, and queue management.

## 2. Project Objectives
- Reduce patient waiting time.
- Manage hospital queues efficiently.
- Make patient registration easier.
- Provide patients with their token information.
- Improve hospital management.

## 3. Technologies Used
- HTML
- CSS
- JavaScript
- Node.js
- Express.js
- SQLite Database
- REST APIs
- GitHub
- Snapdeploy

## 4. Main Features

### Admin Dashboard
- Secure admin login.
- View total patients.
- View waiting and completed patients.
- Manage doctors and departments.
- Manage patient records.
- Call next patient.

### Patient Registration
- Register patients using their name and contact number.
- Select department.
- Assign doctor.
- Generate queue token.

### Patient Portal
Patients can enter their name and contact number to check:
- Token number.
- Doctor name.
- Department.
- Doctor room number.
- Current queue position.
- Estimated waiting time.

### Queue Management
- Call next patient.
- Update patient status.
- Track waiting patients.
- Mark patients as completed.

## 5. Database
The system uses SQLite database.

Main database tables:
- Patients
- Doctors
- Settings

The database stores patient records, doctor information, and system settings.

## 6. Authentication and Authorization
The system includes admin authentication to verify login credentials and protect administrative features.

Authorization controls access to protected dashboard and management operations.

## 7. Backend and APIs
Node.js and Express.js are used for backend development.

The backend provides APIs for:
- Admin login.
- Patient registration.
- Doctor management.
- Queue management.
- Patient status checking.

## 8. Installation and Setup

Requirements:
- Node.js
- npm

Steps:

1. Download or clone the repository.
2. Open the project folder in VS Code or CMD.
3. Install dependencies:

npm install

4. Start the application:

npm start

5. Open your browser and visit:

http://localhost:5000

## 9. Live Deployment
The project is deployed online using Snapdeploy.

Live Website:
https://medicare-hospital-smart-queue-06679.containers.snapdeploy.app/

## 10. GitHub Repository
Source Code:
https://github.com/Hassan321331/medicare-hospital-smart-queue

## 11. Project Team

- Hassan Ashraf (26033)
- Numan Raza (26105)

Department: Electrical Engineering (EE)

Submitted To: Abdul Wahab

## 12. Conclusion
The Medicare Hospital Smart Queue Management System provides an efficient way to manage hospital queues. It improves patient registration, queue tracking, and hospital administration through a simple web-based platform.
