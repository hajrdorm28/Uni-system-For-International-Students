# International Students University System

## Overview

A website that lets international (foreign) students complete their university services online, while Student Affairs staff manage student data, fees, and documents.

## System Flow

1. Students come to the faculty to register.
2. Student data is uploaded on the system (by the staff).
3. Students sign in on the system.
4. The website shows buttons for the different services the student can use.
5. Students choose the service.
6. The system shows the service.
7. The student prints the paper.
8. The student signs the papers.
9. The student uploads the signed papers (payment receipt) to the system.

## Services

1. Medical Examination
2. Enrollment Fees
3. Book Fees
4. Residency Fees
5. Additional Fees that should be paid
6. Notification for any meeting with the staff (via Email)

## Users

- Foreign Students
- Student Affairs

## User Stories

### Foreign Student

**User Story 1**
As a `<Student>`
I want to `<sign in on the system with my account>`
So that `<I can securely access my own services>`

**User Story 2**
As a `<Student>`
I want to `<see buttons for all the available services after signing in>`
So that `<I can easily choose the service I need>`

**User Story 3**
As a `<Student>`
I want to `<choose the Medical Examination service and view its details>`
So that `<I know what is required and can complete it>`

**User Story 4**
As a `<Student>`
I want to `<view and print the Enrollment Fees paper>`
So that `<I can pay the fees and sign the paper>`

**User Story 5**
As a `<Student>`
I want to `<view and print the Book Fees paper>`
So that `<I can pay for my books on time>`

**User Story 6**
As a `<Student>`
I want to `<view and print the Residency Fees paper>`
So that `<I can keep my residency status valid>`

**User Story 7**
As a `<Student>`
I want to `<see any additional fees that should be paid>`
So that `<I don't miss any payment>`

**User Story 8**
As a `<Student>`
I want to `<upload the signed papers (payment receipt) to the system>`
So that `<the faculty can confirm that I completed the service>`

**User Story 9**
As a `<Student>`
I want to `<receive an email notification about any meeting with the staff>`
So that `<I don't miss important appointments>`

**User Story 10**
As a `<Student>`
I want to `<see the status of each service (pending, completed, rejected)>`
So that `<I know what I still need to do>`

### Student Affairs (Staff)

**User Story 11**
As a `<Staff member>`
I want to `<upload the student's data to the system after the student registers at the faculty>`
So that `<the student can sign in and use the services>`

**User Story 12**
As a `<Staff member>`
I want to `<edit or update a student's data>`
So that `<the information stays correct>`

**User Story 13**
As a `<Staff member>`
I want to `<add additional fees to a specific student>`
So that `<the student is informed and can pay them>`

**User Story 14**
As a `<Staff member>`
I want to `<review the signed papers and receipts uploaded by students>`
So that `<I can verify and approve the payments>`

**User Story 15**
As a `<Staff member>`
I want to `<schedule a meeting and send an email notification to the student>`
So that `<the student is informed automatically>`

**User Story 16**
As a `<Staff member>`
I want to `<search for students and track the status of their services>`
So that `<I can follow up with students who haven't completed their services>`

## Functional Requirements

### Authentication and Account Management

- **FR1:** The system shall allow Student Affairs staff to upload and register student data.
- **FR2:** The system shall allow registered students to sign in with a username and password.
- **FR3:** The system shall allow students to reset their password.
- **FR4:** The system shall restrict each user to the features of their role (Student or Student Affairs).

### Services

- **FR5:** The system shall display a button for each available service after the student signs in.
- **FR6:** The system shall show the details of the selected service (Medical Examination, Enrollment Fees, Book Fees, Residency Fees, Additional Fees).
- **FR7:** The system shall generate a printable version of each service form or payment paper.
- **FR8:** The system shall allow students to upload the signed papers or payment receipt (PDF or image).
- **FR9:** The system shall track and display each service's status (Not started, Pending review, Completed, Rejected).

### Staff Functions

- **FR10:** The system shall allow staff to add, edit, and search student records.
- **FR11:** The system shall allow staff to add additional fees to a student's account.
- **FR12:** The system shall allow staff to view, approve, or reject uploaded documents and receipts.
- **FR13:** The system shall allow staff to schedule meetings with students.

### Notifications

- **FR14:** The system shall send an email notification to the student for any meeting with the staff.
- **FR15:** The system shall notify the student when new additional fees are added or when an uploaded document is approved or rejected.

### Language and Reporting

- **FR16:** The system shall support English (and optionally Arabic) for the interface.
- **FR17:** The system shall allow staff to generate reports of paid and unpaid fees per student.

## Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| **Security** | Passwords must be stored encrypted (hashed). All data is transferred over HTTPS. Role-based access control must be enforced. Sessions expire after inactivity. |
| **Privacy** | Students' personal data (passport, medical, payment) must be accessible only to the student and authorized staff. |
| **Availability** | The system should be available 99% of the time, especially during registration periods. |
| **Usability** | The interface must be simple and clear for non-native speakers, with large service buttons and minimal steps. |
| **Maintainability** | The code should be modular so that new services can be added without changing the whole system. |
| **Email Delivery** | Email notifications should be sent within 1 minute of the triggering event. |

# International Students University System – Use Case Diagram

## Actors

- **Foreign Student** (primary): signs in, views and prints service papers, uploads signed papers/receipts, tracks status.
- **Student Affairs Staff** (primary): manages student data and fees, reviews documents, schedules meetings, generates reports.
- **Email Service** (secondary): delivers email notifications to students.

## 1. Student Use Cases

```mermaid
%%{init: {'themeVariables': {'fontSize': '17px', 'edgeLabelBackground': '#ffffff'}}}%%
flowchart LR
    Student(["👤 Foreign Student"]):::student
    Email(["✉️ Email Service"]):::external

    subgraph SYS["International Students University System"]
        direction LR

        UC1(["Sign In"]):::shared
        UC2(["Reset Password"]):::studentUC
        UC3(["View Available Services"]):::studentUC

        subgraph SERV["Services"]
            direction TB
            UC4(["Medical Examination"]):::studentUC
            UC5(["Enrollment Fees"]):::studentUC
            UC6(["Book Fees"]):::studentUC
            UC7(["Residency Fees"]):::studentUC
            UC8(["Additional Fees"]):::studentUC
        end

        UC9(["Print Service Paper"]):::studentUC
        UC10(["Upload Signed Paper / Receipt"]):::studentUC
        UC11(["View Service Status"]):::studentUC
        UC12(["Receive Email Notification"]):::studentUC
    end

    %% Associations
    Student --- UC1
    Student --- UC2
    Student --- UC3
    Student --- UC10
    Student --- UC11
    Student --- UC12
    UC12 --- Email

    %% Include / extend
    UC3 -.->|"<b>«include»</b>"| UC1
    UC2 -.->|"<b>«extend»</b>"| UC1
    UC4 -.->|"<b>«extend»</b>"| UC3
    UC5 -.->|"<b>«extend»</b>"| UC3
    UC6 -.->|"<b>«extend»</b>"| UC3
    UC7 -.->|"<b>«extend»</b>"| UC3
    UC8 -.->|"<b>«extend»</b>"| UC3
    UC9 -.->|"<b>«extend»</b>"| UC5
    UC9 -.->|"<b>«extend»</b>"| UC6
    UC9 -.->|"<b>«extend»</b>"| UC7

    classDef student fill:#1d4ed8,stroke:#1e3a8a,color:#ffffff,stroke-width:2px
    classDef external fill:#ea580c,stroke:#9a3412,color:#ffffff,stroke-width:2px
    classDef studentUC fill:#eff6ff,stroke:#2563eb,color:#0f172a,stroke-width:1.5px
    classDef shared fill:#f1f5f9,stroke:#475569,color:#0f172a,stroke-width:1.5px

    style SYS fill:#f8fafc,stroke:#94a3b8,stroke-width:2px,stroke-dasharray:6 4
    style SERV fill:#dbeafe,stroke:#60a5fa,stroke-dasharray:3 3
```

## 2. Staff Use Cases

```mermaid
%%{init: {'themeVariables': {'fontSize': '17px', 'edgeLabelBackground': '#ffffff'}}}%%
flowchart LR
    Staff(["👤 Student Affairs Staff"]):::staff
    Email(["✉️ Email Service"]):::external

    subgraph SYS["International Students University System"]
        direction LR

        UC1(["Sign In"]):::shared

        subgraph STU["Student Records"]
            direction TB
            UC13(["Register Student Data"]):::staffUC
            UC14(["Edit Student Data"]):::staffUC
            UC15(["Search & Track Students"]):::staffUC
        end

        subgraph FIN["Fees & Documents"]
            direction TB
            UC16(["Add Additional Fees"]):::staffUC
            UC17(["Review Uploaded Documents"]):::staffUC
            UC18(["Approve / Reject Document"]):::staffUC
            UC20(["Generate Fees Reports"]):::staffUC
        end

        UC19(["Schedule Meeting"]):::staffUC
        UC21(["Send Email Notification"]):::shared
    end

    %% Associations
    Staff --- UC1
    Staff --- UC13
    Staff --- UC14
    Staff --- UC15
    Staff --- UC16
    Staff --- UC17
    Staff --- UC19
    Staff --- UC20
    UC21 --- Email

    %% Include
    UC17 -.->|"<b>«include»</b>"| UC18
    UC16 -.->|"<b>«include»</b>"| UC21
    UC18 -.->|"<b>«include»</b>"| UC21
    UC19 -.->|"<b>«include»</b>"| UC21

    classDef staff fill:#0f766e,stroke:#134e4a,color:#ffffff,stroke-width:2px
    classDef external fill:#ea580c,stroke:#9a3412,color:#ffffff,stroke-width:2px
    classDef staffUC fill:#ecfdf5,stroke:#0f766e,color:#0f172a,stroke-width:1.5px
    classDef shared fill:#f1f5f9,stroke:#475569,color:#0f172a,stroke-width:1.5px

    style SYS fill:#f8fafc,stroke:#94a3b8,stroke-width:2px,stroke-dasharray:6 4
    style STU fill:#d1fae5,stroke:#34d399,stroke-dasharray:3 3
    style FIN fill:#d1fae5,stroke:#34d399,stroke-dasharray:3 3
```

# class diagram 
```mermaid
---
config:
  class:
    hideEmptyMembersBox: true
  layout: elk
  theme: base
  themeVariables:
    primaryColor: '#d1fae5'
    primaryTextColor: '#000000'
    primaryBorderColor: '#000000'
    lineColor: '#000000'
    secondaryColor: '#a7f3d0'
    tertiaryColor: '#ecfdf5'
    fontFamily: ''
    fontSize: 16px
    textColor: '#000000'
    mainBkg: '#d1fae5'
    nodeBorder: '#000000'
---
classDiagram
direction BT
    class Role {
	    STUDENT
	    ADMIN
	    ADVISOR
    }

    class ApplicationStatus {
	    PENDING
	    ACCEPTED
	    REJECTED
    }

    class PaymentStatus {
	    PENDING
	    PAID
	    FAILED
    }

    class User {
	    +int id
	    +String fullName
	    +String email
	    -String passwordHash
	    +Role role
	    +String phone
	    +Date createdAt
	    +Date updatedAt
	    +login() : boolean
	    +updateProfile() : void
    }

    class Student {
	    +String nationality
	    -String passportNumber
	    +Date dateOfBirth
	    +EnrollmentStatus status
	    +applyToProgram(Program) : Application
	    +enrollInCourse(Course) : Enrollment
	    +makePayment(amount) : Payment
    }

    class Advisor {
	    +String department
	    +String office
	    +reviewApplication(Application) : void
	    +assignHousing(Student, Housing) : HousingAssignment
    }

    class Program {
	    +int id
	    +String name
	    +DegreeLevel degreeLevel
	    +int durationYears
	    +String language
	    +getAvailableCourses() : Course[]
    }

    class Course {
	    +int id
	    +String code
	    +String title
	    +int credits
	    +generateSyllabus() : Document
    }

    class Application {
	    +int id
	    +ApplicationStatus status
	    +String intakeSemester
	    +Date submittedAt
	    +updateStatus(ApplicationStatus) : void
	    +attachDocument(Document) : void
    }

    class Document {
	    +int id
	    +DocumentType type
	    +String fileUrl
	    +Date uploadedAt
	    +verifyAuthenticity() : boolean
    }

    class Payment {
	    +int id
	    +Decimal amount
	    +PaymentPurpose purpose
	    +PaymentStatus status
	    +Date paidAt
	    +processTransaction() : boolean
	    +generateReceipt() : Document
    }

    class Notification {
	    +int id
	    +String message
	    +boolean isRead
	    +Date createdAt
	    +markAsRead() : void
    }

	<<enumeration>> Role
	<<enumeration>> ApplicationStatus
	<<enumeration>> PaymentStatus
	<<Abstract>> User

    User <-- Student
    User <-- Advisor
    Program "1" -- "*" Course : includes
    Student "1" -- "*" Application : submits
    Program "1" -- "*" Application : receives
    Advisor "1" -- "*" Application : manages
    Student "1" --> "*" Document : owns
    Application "1" --> "*" Document : requires
    Student "1" -- "*" Payment : makes
    User "1" -- "*" Notification : receives

	class Role:::Ash
	class ApplicationStatus:::Ash
	class PaymentStatus:::Ash
	class User:::Ash

	classDef Ash :,stroke-width:1px,stroke-dasharray:none,stroke:#999999,fill:#EEEEEE,color:#000000,stroke-width:1px,stroke-dasharray:none,stroke:#999999,fill:#EEEEEE,color:#000000,stroke-width:1px,stroke-dasharray:none,stroke:#999999,fill:#EEEEEE,color:#000000,stroke-width:1px,stroke-dasharray:none,stroke:#999999,fill:#EEEEEE,color:#000000
```
#ERD

```mermaid
---
config:
  theme: forest
  look: handDrawn
  layout: elk
---
erDiagram
    USER {
        int id PK
        string full_name
        string email UK
        string role
    }

    STUDENT {
        int user_id PK,FK
        string nationality
        string passport_number UK
        date date_of_birth
        string status
    }

    PRINT_TEMPLATE {
        int id PK
        string code UK
        string name
        string description
        string payment_purpose
        text body_html
        int version
        boolean is_active
    }

    PAYMENT {
        int id PK
        decimal amount
        string purpose
        string status
        int student_id FK
    }

    TEMPLATE_FIELD {
        int id PK
        int template_id FK
        string placeholder_key
        string source_entity
        string source_column
        string format_string
        string default_value
        boolean is_required
    }

    PRINT_LOG {
        bigint id PK
        string reference_no UK
        int student_id FK
        int template_id FK
        int template_version
        int requested_by_user_id FK
        string status
        string error_message
        datetime printed_at
    }

    USER ||--o| STUDENT : "is a"
    USER ||--o{ PRINT_LOG : "requested by"
    STUDENT ||--o{ PAYMENT : "makes"
    PRINT_TEMPLATE ||--o{ TEMPLATE_FIELD : "defines"
    PRINT_TEMPLATE ||--o{ PRINT_LOG : "used in"
    STUDENT ||--o{ PRINT_LOG : "generates"
```

#EER

<img width="730" height="903" alt="uni_international" src="https://github.com/user-attachments/assets/4ab01bf5-d6f3-4d06-b496-8c49045edbc8" />


---

# Staff dashboard: services & payment history

**Services page** (`dashboard.html#services`, API `api/staff/services`)

- Staff can rename a service (English + Arabic), change its fee, edit the "what the student must do" text, and switch it on/off.
- Staff can add new services. A new service appears on every student's profile immediately (they print the paper, upload the receipt, staff approve it, exactly like the built-in ones).
- Fee 0 means "no fee" (like Medical Examination).
- Enrollment / Book / Residency fees are still stored per student. Changing the fee on the Services page sets the starting amount for new students; tick *"Also set this fee for all existing students"* to update everybody. Each student's own amounts can also be edited in the *Edit student* form.
- A switched-off service is hidden from students who have not started it. Built-in services cannot be deleted; a custom service can be deleted only while nobody has used it.

**Payments history** (*Fees & payments* page, and *View* on any student; API `GET api/staff/students/{id}/payments`)

- Every time staff approve a paid service / fee, a row is written to the new `Payments` table with the amount at that moment. Changing a price later never changes what a student already paid.
- The student card shows the registration date, the total paid since registration, what is still unpaid, and every payment (date, service, amount, receipt).
- The *Fees & payments* table and the CSV export now include the registration date, paid since registration, and last payment date.

**Database**: two new tables (`ServiceDefinitions`, `Payments`). `Program.cs` calls `SchemaUpgrader`, which creates them in an existing database, adds the four built-in services, and back-fills `Payments` for fees that were approved before this update. No manual migration is needed.

---

# Word (.docx) print format per service

Staff can upload a Word file for any service (*Services* page > *Edit* > **Print format (Word file)**). It is the page the student prints.
Write placeholders where the data must appear; each student gets his own filled copy automatically when he clicks **Print paper**. The page shows the filled Word file and opens the print dialog; the student chooses **Save as PDF** (it needs internet for the `docx-preview` library from a CDN, and pop-ups allowed):

| Placeholder | Filled with |
|-------------|-------------|
| `{{student_name}}` | the student's full name |
| `{{amount}}`, `{{currency}}` | the service fee, e.g. `1,200.00` and `USD` |
| `{{amount_words_ar}}` | the fee in Arabic words, e.g. `ألف ومائتان` |
| `{{academic_year}}` | e.g. `2026/2027` (the year starts in September) |
| `{{student_no}}`, `{{passport}}`, `{{nationality}}`, `{{faculty}}`, `{{program}}`, `{{email}}`, `{{date_of_birth}}` | the student's data |
| `{{service_name}}`, `{{service_name_ar}}` | the service name (English / Arabic) |
| `{{date}}` | today's date (dd/MM/yyyy) |

- Placeholders work in the body, tables, text boxes, headers and footers, and keep the formatting of the text around them. Unknown placeholders stay as typed.
- The amount is the student's own fee for Enrollment / Book / Residency, and the service fee for every other service.
- A service without an uploaded file still prints the website's standard page. Additional fees (added per student) always use the standard page.
- API: `POST/GET/DELETE api/staff/services/{id}/template`, `GET api/staff/services/{id}/template/sample`, `GET api/student/services/{key}/paper`. The student's service rows now carry `hasTemplate`.
- Database: a new table `ServiceTemplates` (created automatically by `SchemaUpgrader`). Files are stored in the uploads folder. No new NuGet package is needed .

