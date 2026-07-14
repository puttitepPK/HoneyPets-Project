# Frontend Guide — Structure and Testing

## Overview
- React 19 + Vite 7, React Router 7, TailwindCSS
- State via Context + localStorage
- Socket.IO Client for real-time notifications
- API access via fetch/axios
- Single backend base URL through `VITE_API_URL` in `.env`

## Prerequisites
- Node.js LTS installed
- Backend running and accessible at the URL set in `VITE_API_URL`

## Getting Started
1) Copy environment file

```bash
# In frontend/
cp .env .env.local  # optional; or edit .env directly
```

2) Set API URL in `.env`

```env
VITE_API_URL=http://localhost:3000
```

3) Install and run

```bash
npm install
npm run dev
```

4) Open the Vite dev server URL (e.g., http://localhost:5173)

5) Production build

```bash
npm run build
npm run preview
```

## Project Structure
```
frontend/
├─ .env
├─ index.html
├─ vite.config.js
├─ tailwind.config.js
├─ postcss.config.js
├─ eslint.config.js
├─ package.json
└─ src/
   ├─ main.jsx
   ├─ App.jsx
   ├─ App.css
   ├─ index.css
   ├─ assets/
   ├─ contexts/
   │  └─ UserContext.jsx
   ├─ components/
   │  ├─ DashboardLayout.jsx
   │  ├─ DashboardSidebar.jsx
   │  ├─ LoadingScreen.jsx
   │  ├─ NotificationBell.jsx
   │  ├─ NotificationBell.css
   │  ├─ ProtectedRoute.jsx
   │  ├─ SharedHeader.jsx
   │  └─ SharedHeader.css
   ├─ hooks/
   │  └─ useSocket.js
   ├─ services/
   │  └─ petService.js
   └─ pages/
      ├─ Home/
      ├─ Login/ (Login, Signup, VerifyOTP, Forgot/Reset Password)
      ├─ VerifyPhoneOTP/
      ├─ YourPets/
      ├─ AdminDashboard/
      ├─ StaffDashboard/
      ├─ BookingsManagement/
      ├─ CheckInOut/
      ├─ PaymentsManagement/
      ├─ GroomingService/
      ├─ PetBoarding/
      └─ About us/
```

## Routing and Access Control
- Public routes: `/home`, `/page/login`, `/page/signup`, `/page/verify-otp`, `/page/verify-phone-otp`, `/page/forgot-password`, `/page/reset-password`, `/page/grooming-service`, `/page/about-contact`, `/page/pet-boarding`, `/page/your-pets`
- Protected (role-based):
  - Admin: `/admin/*` (dashboard, pets, bookings, payments, waiting-approval)
  - Staff: `/staff/*` (dashboard, bookings, checkin, payments)
- Role redirect: `/dashboard` auto-redirects user to their dashboard

Key code refs:
- Routes: frontend/src/App.jsx:74–161
- Role-based redirect: frontend/src/App.jsx:36–55, 140–142
- Protected routes: frontend/src/components/ProtectedRoute.jsx:5–35

## Authentication and User State
- On successful login, the app stores `token` and `user` in `localStorage`
- Context reads `user` on app start and exposes `logout`

Key code refs:
- Context: frontend/src/contexts/UserContext.jsx:10–26, 28–37
- Login flow: frontend/src/pages/Login/Login.jsx:17–45, 30–34, 88–101

## API and Environment
- API base URL: `VITE_API_URL` from `.env` used by Socket and many requests
- Some service files may use absolute URLs; ensure they point to the same backend

Key code refs:
- Socket base URL: frontend/src/hooks/useSocket.js:4
- Pets service (absolute URL): frontend/src/services/petService.js:2

## Real-time Notifications
- Socket connects to `VITE_API_URL`
- After connect, emits `join` and `authenticate` with the userId
- Bell shows unread count, supports mark read/mark all/delete, and optional browser notifications

Key code refs:
- Hook: frontend/src/hooks/useSocket.js:6–28, 21–28
- Bell: frontend/src/components/NotificationBell.jsx:35–75, 88–106, 132–153

## Detailed Manual Testing

1) Login
- Go to `/page/login`
- Enter valid credentials present in backend DB
- Expected: alert success, `token`/`user` saved to localStorage, redirect to `/home`

2) Role-based redirects and protected routes
- Visit `/dashboard` after login:
  - Admin → `/admin/dashboard`
  - Staff → `/staff/dashboard`
  - Others → `/home`
- Directly access `/admin/...` or `/staff/...`:
  - If role mismatch → redirected to the correct dashboard or `/`

3) Header and account menu
- Open any page → top-right shows profile menu if logged in
- Actions: go to Admin/Staff dashboard (depending on role), Edit Profile, Logout

4) Your Pets CRUD
- Navigate to `/page/your-pets`
- Actions: Add, Edit, Delete pet; upload image and vaccine document (Base64)
- Validation: weight > 0, birthYear valid, image file types limited
- Expected: list updates; API responses success

Key code refs:
- Fetch list/load: frontend/src/pages/YourPets/YourPets.jsx:61–81
- Create/Update: frontend/src/pages/YourPets/YourPets.jsx:241–351
- Delete: frontend/src/pages/YourPets/YourPets.jsx:368–392

5) Notifications (real-time)
- Ensure browser Notifications permission is granted when prompted
- With two clients or one client + backend action:
  - Trigger an event that creates a user notification (e.g., admin approves a pet)
  - Expected: bell updates immediately, browser notification appears (if permitted), unread count increments
- Actions:
  - Mark single notification as read
  - Mark all as read
  - Delete a notification

Key code refs:
- Fetch list: frontend/src/components/NotificationBell.jsx:88–106
- Mark single read: frontend/src/components/NotificationBell.jsx:107–130
- Mark all read: frontend/src/components/NotificationBell.jsx:132–153
- Delete: frontend/src/components/NotificationBell.jsx:155–177

6) Staff/Admin dashboards
- Admin: `/admin/dashboard` → navigate pets/bookings/payments/waiting-approval
- Staff: `/staff/dashboard` → navigate bookings/checkin/payments
- Some pages may still display placeholder content (Coming Soon)

7) Logout
- Header menu → Logout
- Expected: clear token/user from localStorage; redirect to login

## Troubleshooting
- Socket not connected:
  - Check `VITE_API_URL` matches backend URL and CORS/socket config
  - See console logs from `useSocket`
- 401 Unauthorized:
  - Token expired/invalid; logout and login again
- API base mismatch:
  - Ensure any hardcoded URLs (e.g., `petService.js`) align with `VITE_API_URL`
- Assets not found in dev:
  - Use paths under `/public` or import assets from `src/assets`

## Useful Scripts
```bash
npm run dev      # start dev server
npm run build    # production build
npm run preview  # preview build locally
npm run lint     # run ESLint
```

## Notes
- When deploying, set `VITE_API_URL` to the public backend URL
- Keep backend and frontend CORS/socket settings aligned
