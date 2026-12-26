import { Route, Routes } from "react-router";

import { RequireStaff } from "../auth/guards";
import { NotFound } from "../components/NotFound";
import { Shell } from "../components/Shell";
import { SignInPage } from "../features/auth/SignInPage";
import { BookingPage } from "../features/bookings/BookingPage";
import { BookingsPage } from "../features/bookings/BookingsPage";
import { CatalogPage } from "../features/catalog/CatalogPage";
import { DisputesPage } from "../features/disputes/DisputesPage";
import { PaymentsPage } from "../features/payments/PaymentsPage";
import { PayoutsPage } from "../features/payments/PayoutsPage";
import { AuditPage } from "../features/reports/AuditPage";
import { OverviewPage } from "../features/reports/OverviewPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { ShiftsPage } from "../features/shifts/ShiftsPage";
import { UsersPage } from "../features/users/UsersPage";
import { KycPage } from "../features/verification/KycPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/sign-in" element={<SignInPage />} />
      <Route element={<RequireStaff />}>
        <Route element={<Shell />}>
          <Route index element={<OverviewPage />} />
          <Route path="/kyc" element={<KycPage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/bookings/:id" element={<BookingPage />} />
          <Route path="/shifts" element={<ShiftsPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/payouts" element={<PayoutsPage />} />
          <Route path="/disputes" element={<DisputesPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/audit" element={<AuditPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
