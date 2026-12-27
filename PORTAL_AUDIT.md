# SEVA Master of Social Work College, Raichur
Affiliated to Raichur University, Raichur

## Engineering audit and release checks

This is a local engineering pass using synthetic data in an isolated MongoDB database. The portal still needs staging validation before release.

### What changed

- **Accounts and privacy.** Public signup creates students. Staff creation requires admin access. Authenticated API requests load the active account and role. Profile lookup now supplies the record that session refresh expects. Password changes use the current account. New verifiers use salted scrypt. Retain the existing PASSWORD_SALT for legacy accounts. Configure JWT_SECRET, MONGODB_URI and CLIENT_HOST on Render. Password reset needs working SMTP settings. The server waits for MongoDB before listening.
- **Account deletion.** The admin UI deletes the account only. It no longer sends simultaneous deletes across unrelated services or claims academic records were erased. Review the institution’s retention policy before implementing permanent data removal.
- **Navigation and branding.** Updated login, signup, metadata, templates, role routing, mobile drawer behavior, theme persistence and account editing. The current course forms assume MSW semesters 1 through 4. Historical data files were left intact.
- **Academic records.** Existing marks are restored by date, slot and section. Missing and fractional attendance inputs are excluded. Semester and faculty attendance are shown separately because the data lacks a common class identifier and reliable semester mapping. Score summaries retain zero, ignore incomplete totals and handle absent subject lists. Existing institutional thresholds and stored GPA values still need academic sign-off.
- **Assistant and communications.** Removed redundant assistant authentication and duplicate handlers. Scoped notice lookups, bounded requests, improved feedback errors and fixed mentor roster lookup. Notifications now use the current account and persist read state. Empty chat lists render a message. Server drafts use account and scope keys, omit credential fields and expire after seven days. Confirm the retention period before publishing.
- **Campus services.** Added targeted notice editing and HTTPS links, deadline-aware scholarship status, prioritized grievances and resolution. Library inventory changes use conditional writes and compensating updates. A process crash between writes could still require stock reconciliation. Fees record a payment declaration and generate a receipt. No payment gateway or bank settlement is included.
- **Reports and uploads.** Report exports use filtered rows and load ExcelJS on demand. Upload history now stores summaries and supports pagination. Restore is unavailable because the current uploads lack before-images. The portal needs a reviewed backup and restoration design to offer that action safely.

### Local verification

- Run `npx vitest run` and `npm run build` from the frontend directory. Run `node --check` on changed backend JavaScript files and `npx cross-env NODE_OPTIONS=--experimental-vm-modules jest --runInBand` from the backend directory.
- The local API run included student signup and five role logins, then 33 requests exercising notices, grievance resolution, fee recording, book checkout and return, scholarships, attendance, assistant query/status/feedback/clear and ask, inbox updates, history, profile sync, mentor lists and draft persistence. The checks used synthetic records. They did not send real emails or transfer funds.
- Chromium loaded the 45 paths below at 375 and 1440 pixels in both themes across the development passes. The checks sampled page content, requested path, document width, JavaScript exceptions and server errors. Selected paths were rerun after fixes. Empty test accounts returned expected missing-record responses. These checks cannot establish contrast compliance, absence of internal clipping, correctness of every control, or complete workflow coverage. The mobile Excel export check downloaded scholarship and library workbooks and confirmed data rows.

### Remaining checks before deployment

- Complete the endpoint-by-endpoint permission matrix, particularly record ownership across legacy academic, mentoring, messaging, upload and socket paths. The shared authentication check is only a baseline. Review remaining production error handlers, logs and pagination. Run a dedicated security review before using real student data.
- Validate physical barcode scanning, switching cameras, image recognition, live providers, external knowledge results, reset delivery, file uploads, meeting and chat delivery, multiple semesters, GPA and placement workflows on staging. Verify theme contrast, desktop and mobile interactions and accessibility with representative data. Test data migration, simultaneous writes and recovery.
- The build reports third-party Rollup annotation warnings and large bundles. Node flags Jest VM modules as experimental. A warning-free build and a full regression certification remain outstanding. No hosting or Atlas changes were made.
- Set VITE_API_URL, VITE_SOCKET_URL and VITE_SITE_URL for the intended deployment. Keep the frontend and API versions paired. Use a test database for validation.

### Route inventory

- `/`
- `/about-developers`
- `/admin/add-user`
- `/admin/dashboard`
- `/admin/data`
- `/admin/mentor-assignment`
- `/admin/upload-history`
- `/admin/users`
- `/campus-buddy`
- `/career-review`
- `/director/dashboard`
- `/director/mentors`
- `/director/users`
- `/faculty/dashboard`
- `/faculty/profile`
- `/faculty/take-attendance`
- `/fees`
- `/forgot-password`
- `/grievance`
- `/hod/dashboard`
- `/hod/mentors`
- `/library`
- `/login`
- `/meetings`
- `/mentee/dashboard`
- `/mentees`
- `/mentor-details`
- `/mentor-mentee-conversation`
- `/notices`
- `/placement`
- `/po-attainment-grading`
- `/report`
- `/reset-password/sample`
- `/scholarships`
- `/scorecard`
- `/settings`
- `/signup`
- `/student/academic`
- `/student/admission`
- `/student/attendance`
- `/student/profile`
- `/student/ptm`
- `/student/tyl-scorecard`
- `/threads`
- `/updates`

### Changed files

Paths are relative to each project root. This report is the additional root file `PORTAL_AUDIT.md`.

#### `back msw/Backend-main`

- `src/controllers/CampusBuddy/campusBuddy.js`
- `src/controllers/Complain/ComplaintController.js`
- `src/controllers/Student/studentProfileController.js`
- `src/controllers/authController.js`
- `src/controllers/classAttendanceController.js`
- `src/controllers/errorController.js`
- `src/controllers/feeController.js`
- `src/controllers/libraryController.js`
- `src/controllers/noticeController.js`
- `src/controllers/notificationController.js`
- `src/controllers/scholarshipController.js`
- `src/controllers/userController.js`
- `src/index.js`
- `src/models/Complain/Complaint.js`
- `src/models/Notice.js`
- `src/models/User.js`
- `src/rag.js`
- `src/routes/CampusBuddy/campusBuddy.js`
- `src/routes/Complain/ComplaintRoutes.js`
- `src/routes/Student/mentorRoutes.js`
- `src/routes/Student/studentProfileRoutes.js`
- `src/routes/Student/studentRoutes.js`
- `src/routes/attendanceRoutes.js`
- `src/routes/classAttendanceRoutes.js`
- `src/routes/drafts.js` (new)
- `src/routes/feeRoutes.js`
- `src/routes/libraryRoutes.js`
- `src/routes/noticeRoutes.js`
- `src/routes/notificationRoutes.js`
- `src/routes/scholarshipRoutes.js`
- `src/routes/uploadHistory.js` (new)
- `src/routes/userRoutes.js`
- `src/server.js`
- `src/services/academicCalculator.js`
- `src/services/campusBuddy.js`
- `src/services/geminiApi.js`
- `src/tests/portal.test.js` (new)
- `src/utils/access.js` (new)
- `src/utils/catalog.js` (new)
- `src/utils/db.js`
- `src/utils/email.js`
- `src/utils/passwordHelper.js`

#### `front msw/Frontend-main`

- `eslint.config.mjs`
- `index.html`
- `src/App.jsx`
- `src/apiCalls.js`
- `src/apiCalls.test.js`
- `src/components/chat/ChatConversationItem.jsx`
- `src/components/chat/ChatConversationList.jsx`
- `src/components/notification/NotificationItem.jsx`
- `src/context/SettingsContext.jsx`
- `src/hooks/useDraftPersistence.js`
- `src/hooks/useNotifications.jsx`
- `src/hooks/usePortalList.js` (new)
- `src/hooks/usePortalList.test.jsx` (new)
- `src/layouts/DashboardLayout.jsx`
- `src/layouts/header/NotificationsPopover.jsx`
- `src/layouts/sidebar/NavConfig.jsx`
- `src/layouts/sidebar/NavConfig.test.jsx` (new)
- `src/pages/AboutDevelopers.jsx`
- `src/pages/Admin/AddMiniProjectDetails.jsx`
- `src/pages/Admin/AddMoocDetails.jsx`
- `src/pages/Admin/AddStudents.jsx`
- `src/pages/Admin/AddTylMarks.jsx`
- `src/pages/Admin/UploadHistory.jsx`
- `src/pages/Admin/ViewUsers.jsx`
- `src/pages/Complain/Complaint.jsx`
- `src/pages/Faculty/TakeAttendance.jsx`
- `src/pages/Fees/Fees.jsx`
- `src/pages/Grievance/Grievance.jsx`
- `src/pages/Library/Library.jsx`
- `src/pages/Login.jsx`
- `src/pages/Notices/Notices.jsx`
- `src/pages/Report/Report.jsx`
- `src/pages/Scholarships/Scholarships.jsx`
- `src/pages/Scorecard/External.jsx`
- `src/pages/Scorecard/Iat.jsx`
- `src/pages/Student/Attendance.jsx`
- `src/pages/Student/StudentDetailsForm.jsx`
- `src/pages/Student/StudentProfile.jsx`
- `src/pages/Users/Signup.jsx`
- `src/pages/Users/User.jsx`
- `src/pages/Users/UserForm.jsx`
- `src/pages/Users/UserList.jsx`
- `src/utils/attendanceEligibility.js`
- `src/utils/attendanceEligibility.test.js`
- `src/utils/axios.js`
- `src/utils/axios.test.js`
- `src/utils/scoreCalculator.js`
- `src/utils/scoreCalculator.test.js`
- `vite.config.js`
