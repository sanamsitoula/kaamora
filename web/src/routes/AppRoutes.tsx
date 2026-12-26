import { Route, Routes } from "react-router";

import { RequireRole, RequireSession, RoleHome } from "../auth/guards";
import { NotFound } from "../components/NotFound";
import { Shell } from "../components/Shell";
import { SignInPage } from "../features/auth/SignInPage";
import { JobPage } from "../features/business/JobPage";
import { JobsPage } from "../features/business/JobsPage";
import { NewJobPage } from "../features/business/NewJobPage";
import { ShiftPage as BusinessShiftPage } from "../features/business/ShiftPage";
import { ShiftsPage as BusinessShiftsPage } from "../features/business/ShiftsPage";
import { BookServicePage } from "../features/customer/BookServicePage";
import { ServicesPage } from "../features/customer/ServicesPage";
import { BookingPage } from "../features/shared/BookingPage";
import { BookingsPage } from "../features/shared/BookingsPage";
import { DisputesPage } from "../features/shared/DisputesPage";
import { NotificationsPage } from "../features/shared/NotificationsPage";
import { PrivacyPage } from "../features/shared/PrivacyPage";
import { ProfilePage } from "../features/shared/ProfilePage";
import { RatingsPage } from "../features/shared/RatingsPage";
import { VerificationPage } from "../features/shared/VerificationPage";
import { ApplicationsPage } from "../features/student/ApplicationsPage";
import { AvailabilityPage } from "../features/student/AvailabilityPage";
import { EarningsPage } from "../features/student/EarningsPage";
import { StudentHomePage } from "../features/student/StudentHomePage";
import { ShiftPage } from "../features/student/ShiftPage";
import { ShiftsPage } from "../features/student/ShiftsPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/sign-in" element={<SignInPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route element={<RequireSession />}>
        <Route element={<Shell />}>
          <Route index element={<RoleHome />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/disputes" element={<DisputesPage />} />
          <Route path="/profile" element={<ProfilePage />} />

          <Route path="/customer" element={<RequireRole roles={["customer"]} />}>
            <Route index element={<RoleHome />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="bookings/:id" element={<BookingPage />} />
            <Route path="services" element={<ServicesPage />} />
            <Route path="services/:id" element={<BookServicePage />} />
          </Route>

          <Route path="/student" element={<RequireRole roles={["student"]} />}>
            <Route index element={<StudentHomePage />} />
            <Route path="gigs" element={<BookingsPage />} />
            <Route path="gigs/:id" element={<BookingPage />} />
            <Route path="shifts" element={<ShiftsPage />} />
            <Route path="shifts/:id" element={<ShiftPage />} />
            <Route path="applications" element={<ApplicationsPage />} />
            <Route path="availability" element={<AvailabilityPage />} />
            <Route path="earnings" element={<EarningsPage />} />
          </Route>

          <Route path="/business" element={<RequireRole roles={["business"]} />}>
            <Route index element={<RoleHome />} />
            <Route path="shifts" element={<BusinessShiftsPage />} />
            <Route path="shifts/:id" element={<BusinessShiftPage />} />
            <Route path="jobs" element={<JobsPage />} />
            <Route path="jobs/new" element={<NewJobPage />} />
            <Route path="jobs/:id" element={<JobPage />} />
          </Route>

          <Route element={<RequireRole roles={["student", "business"]} />}>
            <Route path="/verification" element={<VerificationPage />} />
          </Route>
          <Route element={<RequireRole roles={["customer", "student"]} />}>
            <Route path="/ratings" element={<RatingsPage />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
