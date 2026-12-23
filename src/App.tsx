import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import Loader from './common/Loader';
import PageTitle from './components/PageTitle';
import useIdleTimeout from './hooks/useIdleTimeout';
import SignIn from './pages/Authentication/SignIn';
import SignUp from './pages/Authentication/SignUp';
import Calendar from './pages/Calendar';
import Chart from './pages/Chart';
import ECommerce from './pages/Dashboard/ECommerce';
import FormElements from './pages/Form/FormElements';
import FormLayout from './pages/Form/FormLayout';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Tables from './pages/Tables';
import Alerts from './pages/UiElements/Alerts';
import Buttons from './pages/UiElements/Buttons';
import DefaultLayout from './layout/DefaultLayout';
import GpTables from './pages/GpTables';
import BsnlTables from './pages/BsnlTables';
import BsnlExchangeDetailView from './components/Tables/BsnlExchangeDetailView';
import GpDetailView from './components/Tables/GpDetailView';
import AerialDetailView from './components/Tables/AerialDetailView';
import States from './components/Tables/States';
//import Districts from './components/Tables/Districts';
//import Blocks from './components/Tables/Blocks';
import Gpslist from './components/Tables/Gpslist';
import Users from './components/Tables/Users';
import Employees from './components/Tables/Employees';
import AerailTables from './pages/UiElements/AerailTables';
import SurveyTabs from './components/Tables/SurveyTabs';
import BsnlEdit from './components/Tables/BsnlEdit';
import GpEdit from './components/Tables/GpEdit';
import AerialEdit from './components/Tables/AerialEdit';
import GroundDetailView from './components/Tables/GroundDetailView';
import CompaniesTable from './components/Tables/CompaniesTable';
import HotoDetailView from './components/Tables/HotoDetailView';
import HotoEdit from './components/Tables/HotoEdit';
import FileUpload from './components/Uploads/KmlManager';
import KMLUpload from './components/KMLUpload/index';
import KmlTable from './components/Uploads/DataTable';
import RoutePlanning from './components/RoutePlanning/index';

// Added new imports for Route Planning dropdown menu components
import RouteList from './components/RoutePlanning/RouteList';
import RouteReports from './components/RoutePlanning/Reports';
import RouteGPList from './components/RoutePlanning/RouteGPList';
import Login from './pages/Authentication/Login';
import Signup from './pages/Authentication/SignUPNew';
import SmartInventory from './components/SmartInventory/index';
import IndexChart from './components/DepthChart/index';
import MachineDataTable from './components/DepthChart/MachineData';
import MachineManagement from './components/MachineManagement/index';
import FirmManagement from './components/FirmManagement/index';
import MainIndex from './components/DepthChart/MainIndex';
import LiveTrack from './components/DepthChart/LiveTrack';
import Eventreport from './components/DepthChart/UGConstView';
import Report from './components/DepthChart/UGConst';
import UGProgressMap from './components/DepthChart/UGProgressMap';
import AerialProgressMap from './components/DepthChart/AerialProgressMap';
import Construction from './components/DepthChart/Construction';
import AerialList from './components/DepthChart/AerialList';
import InstallationPage from './components/DepthChart/Installation/Installation';
import OTDRPage from './components/OTDR';
import GPInstallationDetailView from './components/DepthChart/Installation/GPInstallationDetailView';
import BlockInstallationDetailView from './components/DepthChart/Installation/BlockInstallationDetailView';
import GPInstallationEdit from './components/DepthChart/Installation/GPInstallationEdit';
import BlockInstallationEdit from './components/DepthChart/Installation/BlockInstallationEdit';
import Dashboard from './components/DepthChart/MachineWorkChart/Dashboard';
import GPListData from './components/GPList';
import ScrollToTop from './components/Breadcrumbs/ScrollToTop';
import BlocksManagement from './components/BlocksManagement/index';
import BlockGPList from './components/BlocksManagement/BlockGpList';
import SurveyDashboard from './components/Dashboards/SurveyDashboard';
import ConstructionDashboard from './components/Dashboards/ConstructionDashboard';
import InstallationDashboard from './components/Dashboards/InstallationDashboard';
import ExecutiveDashboard from './components/Dashboards/ExecutiveDashboard';
import DailyProgressReport from './components/Dashboards/DailyProgressReport';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Terms from './pages/Terms';
import NotFound from './pages/NotFound';
import JointDetails from './components/Joints/JointsDetails';
import MachineReports from './components/MachineManagement/Reports';
import MachineDetails from './components/MachineManagement/Reports/MachineItem';
import MachineSurveyDashboard from './components/MachineManagement/MachineSummary';
import AerialBlockActivity from './components/AerialBlockActivity';
import NewConstructionDashboard from './components/Dashboards/NewConstructionDashboard';
import AerialDashboard from './components/Dashboards/AerialDashboard';
import ExecutiveConstructionView from './components/Dashboards/ExecutiveConstructionView';
import ConstructionIssues from './components/DepthChart/ConstructionIssues';
import ProtectedRoute, { PublicRoute } from './components/ProtectedRoute';
import NewInstallationDashboard from './components/Dashboards/NewInstallationDashboard';
import GPChecklist from './components/GPChecklist';
import GPChecklistList from './components/GPChecklist/List';
import GPChecklistView from './components/GPChecklist/View';
import BlockRouterChecklist from './components/BlockRouterChecklist';
import ATChecklist from './components/ATChecklist';
import BlockRouterChecklistView from './components/BlockRouterChecklist/List/BlockRouterChecklistView';
import BlockChecklistList from './components/BlockRouterChecklist/List';
import ATChecklistList from './components/ATChecklist/List';
import ATBlockRackView from './components/ATChecklist/List/ATBlockRackView';
import ATBlockRouterView from './components/ATChecklist/List/ATBlockRouterView';
import OverallMap from './components/OverallMap';
import AuditLogs from './components/AuditLogs';
import PaymentsPage from './components/Payments';
import { hasPaymentsAccess } from './utils/accessControl';
import AerialView from './components/DepthChart/AerialView';
import PoleStringView from './components/DepthChart/PoleStringView';
import MainDashboard from './components/Dashboards/MainDashboard';

function App() {
  const [loading, setLoading] = useState<boolean>(true);
  const { pathname } = useLocation();
  useIdleTimeout();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    setTimeout(() => setLoading(false), 1000);
  }, []);

  const isAuthRoute =
    pathname === '/auth/signin' ||
    pathname === '/auth/signup' ||
    pathname === '/machine-activity' ||
    pathname === '/aerial-activity' ||
    pathname === '/gp-checklist' ||
    pathname === '/block-router-checklist' ||
    pathname === '/at-checklist' ||
    pathname === '/privacy' ||
    pathname === '/terms';

  return loading ? (
    <Loader />
  ) : (
    <>
      <ScrollToTop />
      {isAuthRoute ? (
        <PublicRoute>
          <Routes>
            <Route
              path="/auth/signin"
              element={
                <>
                  <PageTitle title="Signin | Tricad" />
                  {/* <SignIn /> */}
                  <Login />
                </>
              }
            />
            <Route
              path="/auth/signup"
              element={
                <>
                  <PageTitle title="Signup | Tricad" />
                  {/* <SignUp /> */}
                  <Signup />
                </>
              }
            />
            <Route
              path="/machine-activity"
              element={
                <>
                  <PageTitle title="Machine Activity" />
                  <MachineSurveyDashboard />
                </>
              }
            />
            <Route
              path="/aerial-activity"
              element={
                <>
                  <PageTitle title="Aerial Activity" />
                  <AerialBlockActivity />
                </>
              }
            />
            <Route
              path="/gp-checklist"
              element={
                <>
                  <PageTitle title="GP Checklist" />
                  <GPChecklist />
                </>
              }
            />
            <Route
              path="/block-router-checklist"
              element={
                <>
                  <PageTitle title="Block Router Checklist" />
                  <BlockRouterChecklist />
                </>
              }
            />

            <Route
              path="/at-checklist"
              element={
                <>
                  <PageTitle title="AT (Acceptance Test) Checklist" />
                  <ATChecklist />
                </>
              }
            />

            <Route
              path="/privacy"
              element={
                <>
                  <PageTitle title="PrivacyPolicy" />
                  <PrivacyPolicy />
                </>
              }
            />
            <Route
              path="/terms"
              element={
                <>
                  <PageTitle title="Terms" />
                  <Terms />
                </>
              }
            />
          </Routes>
        </PublicRoute>
      ) : (
        <>
          <ProtectedRoute>
            <Routes>
              <Route
                index
                element={
                  <>
                    <PageTitle title="Tricad Sign In" />
                    {/* <SignIn /> */}
                    <Login />
                  </>
                }
              />
              <Route
                path="/calendar"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Tricad" />
                      <Calendar />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Tricad Dashboard" />
                      {/* <ECommerce /> */}
                      {/* <MainDashboard/> */}
                       <OverallMap />
                    </DefaultLayout>
                  </>
                }
              />
              
              {/* <Route
                path="/overall-map"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Overall Map" />
                      <OverallMap />
                    </DefaultLayout>
                  </>
                }
              /> */}
              <Route
                path="/dashboards/survey-dashboard"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="UG Survey Dashboard" />
                      <SurveyDashboard />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/dashboards/construction-dashboard"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Survey Dashboard" />
                      {/* <ConstructionDashboard /> */}
                      <NewConstructionDashboard />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/dashboards/aerial-dashboard"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Aerial Dashboard" />
                      <AerialDashboard />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/dashboards/executive-construction-view"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Executive Construction View" />
                      <ExecutiveConstructionView />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/dashboards/executive-construction-view/full-map"
                element={
                  <>
                    <PageTitle title="Executive Construction View - Full Map" />
                    <ExecutiveConstructionView fullView />
                  </>
                }
              />

              <Route
                path="/dashboards/Executive-dashboard"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Survey Dashboard" />
                      <ExecutiveDashboard />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/dashboards/daily-progress"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Survey Dashboard" />
                      <DailyProgressReport />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/dashboards/installation-dashboard"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Survey Dashboard" />
                      {/* <InstallationDashboard /> */}
                      <NewInstallationDashboard />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/profile"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Profile" />
                      <Profile />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/forms/form-elements"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Form Elements" />
                      <FormElements />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/forms/form-layout"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Form Layout" />
                      <FormLayout />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/tables"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Tables" />
                      <Tables />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Survey" />
                      <SurveyTabs />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/gplist"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Gp Survey List" />
                      <GpTables />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/gp-detail-view/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Gp Detail View" />
                      <GpDetailView />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/bsnllist"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Block Survey List" />
                      <BsnlTables />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/aeriallist"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Aerial Survey List" />
                      <AerailTables />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/aerial-detail-view/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Aerial Detail View" />
                      <AerialDetailView />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/underground-detail-view/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="UnderGround Detail View" />
                      <GroundDetailView />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/joint/:jointId"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Joint Detail View" />
                      <JointDetails />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/bsnl-detail-view/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Block Survey Detail View" />
                      <BsnlExchangeDetailView />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/hoto-detail-view/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="HOTO Survey Detail View" />
                      <HotoDetailView />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/hoto-edit/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="HOTO Edit Form" />
                      <HotoEdit />
                    </DefaultLayout>
                  </>
                }
              />
              {/* Updated Route Planning Route - changed path to be consistent with other route planning paths */}
              <Route
                path="/route-planning/builder"
                element={
                  <>
                    <PageTitle title="Route Planning" />
                    <RoutePlanning />
                  </>
                }
              />

              {/* Route Planning Routes */}
              <Route
                path="/route-planning/route-list"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Route List" />
                      <RouteList />
                    </DefaultLayout>
                  </>
                }
              />

              {/* New GP List Route*/}
              <Route
                path="/route-planning/route-list/gplist/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Route GP List" />
                      <RouteGPList />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/settings"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Settings" />
                      <Settings />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/chart"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Basic Chart" />
                      <Chart />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/ui/alerts"
                element={
                  <>
                    <PageTitle title="Alerts" />
                    <Alerts />
                  </>
                }
              />
              <Route
                path="/ui/buttons"
                element={
                  <>
                    <PageTitle title="Buttons" />
                    <Buttons />
                  </>
                }
              />
              <Route
                path="/master/states"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="States" />
                      <States />
                    </DefaultLayout>
                  </>
                }
              />
              {/*<Route
      path="/master/district"
      element={
        <>
           <DefaultLayout>
          <PageTitle title="Districts" />
          <Districts />
          </DefaultLayout>
        </>
      }
    />
    <Route
      path="/master/blocks"
      element={
        <>
           <DefaultLayout>
          <PageTitle title="Blocks" />
          <Blocks />
          </DefaultLayout>
        </>
      }
    />*/}
              <Route
                path="/master/gpslist"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="GpList" />
                      <Gpslist />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/managementlist/users"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Users" />
                      <Users />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/managementlist/employees"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Employees" />
                      <Employees />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/managementlist/companies"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Companies" />
                      <CompaniesTable />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/managementlist/gplist"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="GPList" />
                      <GPListData />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/survey/bsnl-edit/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Bsnl Edit Form" />
                      <BsnlEdit />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/survey/gp-edit/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="GP Edit Form" />
                      <GpEdit />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/survey/Aerail-edit/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Aerail Edit Form" />
                      <AerialEdit />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/kmlfileupload"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Kml File Upload" />
                      <FileUpload />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/gp-points-filter"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Filter GP Points" />
                      <KMLUpload />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/smart-inventory"
                element={
                  <>
                    <SmartInventory />
                  </>
                }
              />
              <Route
                path="/depth-chart"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="depth chart" />
                      <IndexChart />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/blocks-management"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Blocks Management" />
                      <BlocksManagement />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/blocks-management/gplist/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="BlockGPList" />
                      <BlockGPList />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/machine-data"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Machine-Data" />
                      <MachineDataTable />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/machine-management/machines"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="machine-management" />
                      <MachineManagement />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="machine-management/machine-tracking"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Charts & Reports" />
                      <MainIndex />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="machine-management/machine-reports"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Reports" />
                      <MachineReports />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="machine-management/machine-details/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Reports" />
                      <MachineDetails />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/machine-management/firm"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Firm Management" />
                      <FirmManagement />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/live-track"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="live-track" />
                      <LiveTrack />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/construction-details"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="construction-details" />
                      <Eventreport />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/construction-progress-map"
                element={
                  <>
                      <PageTitle title="construction-progress-map" />
                      <UGProgressMap />

                  </>
                }
              />
              <Route
                path="/aerial-progress-map"
                element={
                  <>
                    <PageTitle title="aerial-progress-map" />
                    <AerialProgressMap />
                  </>
                }
              />
              <Route
                path="/construction-details-aerial"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="construction-details-aerial" />
                      <AerialView />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/pole-stringing-details-aerial"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="pole-stringing-details-aerial" />
                      <PoleStringView />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/construction"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="construction" />
                      <Construction />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/aerial-list"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Aerial List" />
                      <AerialList />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/construction-issues"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Construction Issues" />
                      <ConstructionIssues />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/installation"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Installation Data" />
                      <InstallationPage />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/otdr"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="OTDR" />
                      <OTDRPage />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/installation/gp-detail/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="GP Installation Details" />
                      <GPInstallationDetailView />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/installation/block-detail/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Block Installation Details" />
                      <BlockInstallationDetailView />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/installation/gp-edit/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Edit GP Installation" />
                      <GPInstallationEdit />
                    </DefaultLayout>
                  </>
                }
              />

              <Route
                path="/installation/block-edit/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Edit Block Installation" />
                      <BlockInstallationEdit />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/installation-gp-checklist-list"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="GP Checklist List" />
                      <GPChecklistList />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/installation-gp-checklist/view/:id"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="GP Checklist View" />
                      <GPChecklistView />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/installation-block-checklist-list"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Block Checklist List" />
                      <BlockChecklistList />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/installation-block-checklist/view/:blockId"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Block Checklist View" />
                      <BlockRouterChecklistView />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/at-checklist-data-list"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="AT Checklist Data" />
                      <ATChecklistList />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/at-checklist-data/view/:blockId"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="AT Checklist View" />
                      <ATBlockRackView />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/at-checklist-data/router/view/:blockId"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="AT Checklist View" />
                      <ATBlockRouterView />
                    </DefaultLayout>
                  </>
                }
              />
{/* 
              <Route
                path="/overall-map"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Overall Map" />
                      <OverallMap />
                    </DefaultLayout>
                  </>
                }
              /> */}

              <Route
                path="/audit-logs"
                element={
                  <>
                    <DefaultLayout>
                      <PageTitle title="Audit Logs" />
                      <AuditLogs />
                    </DefaultLayout>
                  </>
                }
              />
              <Route
                path="/payments"
                element={
                  hasPaymentsAccess() ? (
                    <>
                      <DefaultLayout>
                        <PageTitle title="Payments" />
                        <PaymentsPage />
                      </DefaultLayout>
                    </>
                  ) : (
                    <Navigate to="/dashboard" replace />
                  )
                }
              />
              <Route
                path="*"
                element={
                  <>
                    <PageTitle title="404 - Not Found" />
                    <NotFound />
                  </>
                }
              />
            </Routes>
          </ProtectedRoute>
        </>
      )}
    </>
  );
}

export default App;
