package np.kaamsathi.app.ui.navigation

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavController
import androidx.navigation.NavDestination
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.navigation
import androidx.navigation.toRoute
import np.kaamsathi.app.R
import np.kaamsathi.app.domain.model.Role
import np.kaamsathi.app.ui.auth.AuthScreen
import np.kaamsathi.app.ui.auth.BusinessScreen
import np.kaamsathi.app.ui.booking.BookingScreen
import np.kaamsathi.app.ui.common.NotificationsScreen
import np.kaamsathi.app.ui.customer.AccountScreen
import np.kaamsathi.app.ui.customer.BookingsScreen
import np.kaamsathi.app.ui.customer.NewBookingScreen
import np.kaamsathi.app.ui.customer.ServicesScreen
import np.kaamsathi.app.ui.student.AvailabilityScreen
import np.kaamsathi.app.ui.student.EarningsScreen
import np.kaamsathi.app.ui.student.EditProfileScreen
import np.kaamsathi.app.ui.student.GigsScreen
import np.kaamsathi.app.ui.student.KycScreen
import np.kaamsathi.app.ui.student.ProfileScreen
import np.kaamsathi.app.ui.student.ShiftScreen
import np.kaamsathi.app.ui.student.ShiftsScreen

/** The first screen for each kind of visitor. */
enum class Root(val route: Any) {
    AUTH(AuthRoute),
    CUSTOMER(CustomerGraph),
    STUDENT(StudentGraph),
    UNSUPPORTED(BusinessRoute),
}

fun rootFor(role: Role): Root = when (role) {
    Role.CUSTOMER -> Root.CUSTOMER
    Role.STUDENT -> Root.STUDENT
    Role.BUSINESS, Role.OTHER -> Root.UNSUPPORTED
}

private enum class Tab(
    val root: Root,
    val route: Any,
    @param:StringRes val label: Int,
    val icon: ImageVector,
) {
    SERVICES(Root.CUSTOMER, ServicesRoute, R.string.tab_services, Icons.Filled.Home),
    BOOKINGS(Root.CUSTOMER, BookingsRoute, R.string.tab_bookings, Icons.AutoMirrored.Filled.List),
    ACCOUNT(Root.CUSTOMER, AccountRoute, R.string.tab_account, Icons.Filled.AccountCircle),
    GIGS(Root.STUDENT, GigsRoute, R.string.tab_gigs, Icons.Filled.DateRange),
    SHIFTS(Root.STUDENT, ShiftsRoute, R.string.tab_shifts, Icons.Filled.Search),
    EARNINGS(Root.STUDENT, EarningsRoute, R.string.tab_earnings, Icons.Filled.CheckCircle),
    PROFILE(Root.STUDENT, ProfileRoute, R.string.tab_profile, Icons.Filled.AccountCircle),
}

/**
 * All screens. When [root] changes, on signing in or out, every open screen is dropped together
 * with its ViewModel, so nothing of one user's data can reach the next.
 */
@Composable
fun AppNavHost(
    navController: NavHostController,
    root: Root,
    privacyPolicyUrl: String?,
) {
    val startRoot = rememberSaveable { root }
    var shownRoot by rememberSaveable { mutableStateOf(root) }
    LaunchedEffect(root) {
        val atSignIn = navController.currentDestination.isAt(AuthRoute)
        if (root != shownRoot || atSignIn != (root == Root.AUTH)) {
            navController.navigate(root.route) {
                popUpTo(navController.graph.id) { inclusive = true }
                launchSingleTop = true
            }
            shownRoot = root
        }
    }
    val entry by navController.currentBackStackEntryAsState()
    val tabs = remember(shownRoot) { Tab.entries.filter { it.root == shownRoot } }
    val currentTab = tabs.firstOrNull { entry?.destination.isAt(it.route) }

    // Read inside each screen, so that a change does not rebuild the navigation graph.
    val privacyUrl by rememberUpdatedState(privacyPolicyUrl)

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = {
            if (currentTab != null) TabBar(tabs, currentTab) { navController.openTab(tabs, it) }
        },
    ) { padding ->
        NavHost(
            navController,
            startDestination = startRoot.route,
            modifier = Modifier.padding(padding).consumeWindowInsets(padding),
        ) {
            composable<AuthRoute> { AuthScreen(privacyUrl) }
            composable<BusinessRoute> { BusinessScreen(privacyUrl) }
            customerScreens(navController) { privacyUrl }
            studentScreens(navController) { privacyUrl }
            composable<BookingRoute> {
                BookingScreen(
                    bookingId = it.toRoute<BookingRoute>().id,
                    asStudent = shownRoot == Root.STUDENT,
                    onBack = navController.backFrom(it),
                )
            }
            composable<NotificationsRoute> { NotificationsScreen(navController.backFrom(it)) }
        }
    }
}

@Composable
private fun TabBar(tabs: List<Tab>, current: Tab, onOpen: (Tab) -> Unit) {
    NavigationBar {
        tabs.forEach { tab ->
            NavigationBarItem(
                selected = tab == current,
                onClick = { onOpen(tab) },
                icon = { Icon(tab.icon, contentDescription = null) },
                label = { Text(stringResource(tab.label)) },
            )
        }
    }
}

private fun NavDestination?.isAt(route: Any) = this?.hasRoute(route::class) == true

private fun NavController.openTab(tabs: List<Tab>, tab: Tab) = navigate(tab.route) {
    popUpTo(tabs.first().route)
    launchSingleTop = true
}

/**
 * Runs [move] only while [screen] is the open one. A screen still takes taps while it animates
 * away, and a second Back or Open from there would act on the screen that replaced it.
 */
private fun NavController.moveFrom(screen: NavBackStackEntry, move: NavController.() -> Unit) {
    if (currentBackStackEntry == screen) move()
}

private fun NavController.backFrom(screen: NavBackStackEntry): () -> Unit =
    { moveFrom(screen) { popBackStack() } }

private fun NavController.openFrom(screen: NavBackStackEntry, route: Any): () -> Unit =
    { moveFrom(screen) { navigate(route) } }

private fun NavGraphBuilder.customerScreens(nav: NavController, privacyUrl: () -> String?) {
    navigation<CustomerGraph>(startDestination = ServicesRoute) {
        composable<ServicesRoute> { screen ->
            ServicesScreen(
                onOpen = { nav.openFrom(screen, NewBookingRoute(it))() },
                onNotifications = nav.openFrom(screen, NotificationsRoute),
            )
        }
        composable<BookingsRoute> { screen ->
            BookingsScreen(
                onOpen = { nav.openFrom(screen, BookingRoute(it))() },
                onNotifications = nav.openFrom(screen, NotificationsRoute),
            )
        }
        composable<AccountRoute> { screen ->
            AccountScreen(privacyUrl(), nav.openFrom(screen, NotificationsRoute))
        }
        composable<NewBookingRoute> { screen ->
            NewBookingScreen(
                serviceId = screen.toRoute<NewBookingRoute>().serviceId,
                onBack = nav.backFrom(screen),
                onCreated = { id ->
                    nav.moveFrom(screen) {
                        navigate(BookingRoute(id)) { popUpTo<ServicesRoute>() }
                    }
                },
                onSeeBookings = {
                    nav.moveFrom(screen) {
                        navigate(BookingsRoute) { popUpTo<ServicesRoute>() }
                    }
                },
            )
        }
    }
}

private fun NavGraphBuilder.studentScreens(nav: NavController, privacyUrl: () -> String?) {
    navigation<StudentGraph>(startDestination = GigsRoute) {
        composable<GigsRoute> { screen ->
            GigsScreen(
                onOpen = { nav.openFrom(screen, BookingRoute(it))() },
                onNotifications = nav.openFrom(screen, NotificationsRoute),
            )
        }
        composable<ShiftsRoute> { screen ->
            ShiftsScreen(
                onOpen = { nav.openFrom(screen, ShiftRoute(it))() },
                onNotifications = nav.openFrom(screen, NotificationsRoute),
            )
        }
        composable<EarningsRoute> { EarningsScreen(nav.openFrom(it, NotificationsRoute)) }
        composable<ProfileRoute> { screen ->
            ProfileScreen(
                privacyPolicyUrl = privacyUrl(),
                onEdit = nav.openFrom(screen, EditProfileRoute),
                onAvailability = nav.openFrom(screen, AvailabilityRoute),
                onKyc = nav.openFrom(screen, KycRoute),
                onNotifications = nav.openFrom(screen, NotificationsRoute),
            )
        }
        composable<ShiftRoute> { ShiftScreen(it.toRoute<ShiftRoute>().id, nav.backFrom(it)) }
        composable<EditProfileRoute> { EditProfileScreen(nav.backFrom(it)) }
        composable<AvailabilityRoute> { AvailabilityScreen(nav.backFrom(it)) }
        composable<KycRoute> { KycScreen(nav.backFrom(it)) }
    }
}
