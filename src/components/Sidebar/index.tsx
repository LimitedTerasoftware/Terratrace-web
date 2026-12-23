import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { SideBarItem } from './NavLink';
import Tricad from '../../images/logo/Tricad.png';
import TricadLogo from '../../images/logo/favicon.png';
import RouteMap from '../../images/icon/route-map.svg';
import SurveyIcon from '../../images/icon/clipboard-with-a-list-svgrepo-com.svg';
import DashboardIcon from '../../images/icon/dashboard-svgrepo-com.svg';
import SidebarLinkGroup from './SidebarLinkGroup';
import TableIcon from '../../images/icon/table-icon.svg';
import {
  hasInvOnlyAccess,
  hasViewOnlyAccess,
  isIEUser,
  hasIEAerialAccess,
  hasInstallationAccess,
  isNGUser,
  canAccessConstruction,
  isAdminUser,
  hasPaymentsAccess,
  hasConstructionAccess,
  isViewExportUser,
  isUGListOnlyUser,
} from '../../utils/accessControl';
import DropdownUser from './DropDownUser';
import DarkModeSwitcher from './DarkModeSwitcher';
import Smart_Inv from '../../images/icon/internet-world-svgrepo-com.svg';
import Machine from '../../images/icon/mechine.svg';
import ConstructionImg from '../../images/icon/construction-worker.svg';
import { matchPath } from 'react-router-dom';

import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ListCollapse,
  MapPinHouse,
  Cog,
  LocateFixed,
  Building,
  User2Icon,
  UserCircle,
  Globe2Icon,
  Settings,
  Grid3X3,
  BarChart3,
  ClipboardCheck,
  HardHat,
  Wrench,
  TrendingUp,
  Calendar,
  Building2,
  ClipboardXIcon,
  SquareActivityIcon,
  ChartGanttIcon,
  ClipboardIcon,
  AlertTriangle,
  ListCheckIcon,
  ListFilterIcon,
  ListOrdered,
  CheckSquare,
  ConstructionIcon,
  LayoutDashboard,
  IndianRupee,
  Activity,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  toggleSidebar: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, toggleSidebar }) => {
  const location = useLocation();
  const { pathname } = location;
  const trigger = useRef<any>(null);
  const sidebar = useRef<any>(null);
  const viewOnly = hasViewOnlyAccess();
  const InvOnly = hasInvOnlyAccess();
  const ieUser = isIEUser();
  const ieAerialAccess = hasIEAerialAccess();
  const ngUser = isNGUser();
  const constructionUser = hasConstructionAccess();
  const adminUser = isAdminUser();
  const paymentsAccess = hasPaymentsAccess();
  const installationAccess = hasInstallationAccess();
  const canAccessConstructionTab = canAccessConstruction();
  const viewExportUser = isViewExportUser();
  const ugListOnlyUser = isUGListOnlyUser();

  const storedSidebarExpanded = localStorage.getItem('sidebar-expanded');
  const [sidebarExpanded, setSidebarExpanded] = useState(
    storedSidebarExpanded === null ? false : storedSidebarExpanded === 'true',
  );

  const surveyMatch = matchPath({ path: '/survey/*' }, pathname);
  const constructionMatch = matchPath({ path: '/construction/*' }, pathname);
  const installationMatch = matchPath({ path: '/installation/*' }, pathname);

  useEffect(() => {
    const clickHandler = ({ target }: MouseEvent) => {
      if (!sidebar.current || !trigger.current) return;
      if (
        !isOpen ||
        sidebar.current.contains(target) ||
        trigger.current.contains(target)
      )
        return;
      toggleSidebar();
    };
    document.addEventListener('click', clickHandler);
    return () => document.removeEventListener('click', clickHandler);
  });

  useEffect(() => {
    const keyHandler = ({ keyCode }: KeyboardEvent) => {
      if (!isOpen || keyCode !== 27) return;
      toggleSidebar();
    };
    document.addEventListener('keydown', keyHandler);
    return () => document.removeEventListener('keydown', keyHandler);
  });

  useEffect(() => {
    localStorage.setItem('sidebar-expanded', sidebarExpanded.toString());
    if (sidebarExpanded) {
      document.querySelector('body')?.classList.add('sidebar-expanded');
    } else {
      document.querySelector('body')?.classList.remove('sidebar-expanded');
    }
  }, [sidebarExpanded]);

  return (
    <aside
      className={`fixed left-0 top-0 z-9999 flex h-screen transition-all transform  bg-black duration-300 ease-linear dark:bg-boxdark 
          ${isOpen ? 'w-64' : 'w-18'}
          transform
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
          md:translate-x-0
          
        `}
    >
      {/* Toggle Button */}

      <button
        onClick={toggleSidebar}
        className={`absolute -right-4 top-10 transform -translate-y-1/2 w-6 h-6 bg-white border border-gray-200 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-700 focus:outline-none shadow-md hover:shadow-lg transition-all duration-200`}
      >
        {isOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
      </button>

      <div className="h-full flex flex-col">
        <div
          className={`flex items-center h-16 px-4 flex-shrink-0 ${isOpen ? 'justify-start' : 'justify-center'}`}
        >
          <div className="flex items-center">
            <NavLink to="/dashboard">
              {!isOpen && (
                <img
                  src={TricadLogo}
                  alt="Logo"
                  className="w-[30px] ml-[-1px]"
                />
              )}
              <span
                className={`ml-2 text-xl font-semibold ${isOpen ? 'block' : 'hidden'}`}
              >
                <img src={Tricad} alt="Logo" className="w-[180px]" />
              </span>
            </NavLink>
          </div>
        </div>

        <div className="flex-1 px-3 py-4 overflow-y-auto custom-scrollbar">
          <h3
            className={`mb-4 ${isOpen ? 'ml-4' : 'ml-0'}  text-sm font-semibold text-bodydark2`}
          >
            Menu
          </h3>

          <ul className="space-y-2">
            {/* IF NG USER - Show ONLY Survey */}
            {ngUser ? (
              <SideBarItem
                icon={SurveyIcon}
                label="Survey"
                isOpen={isOpen}
                isActive={!!surveyMatch}
                path="/survey"
              />
            ) : ieUser ? (
              /* IF IE USER - Show Construction Dashboard + GIS Inventory */
              <>
                {!ugListOnlyUser && (
                <li>
                  <NavLink
                    to="/dashboards/construction-dashboard"
                    className={`
                      flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg
                      transition-colors duration-200 text-bodydark1
                      ${
                        pathname.includes('construction-dashboard')
                          ? 'bg-graydark dark:bg-meta-4'
                          : 'hover:bg-graydark dark:hover:bg-meta-4'
                      }
                      ${!isOpen ? 'w-[44px] justify-center' : ''}
                    `}
                  >
                    <div className="min-w-[20px] flex justify-center">
                      <HardHat className="w-5 h-5" />
                    </div>
                    {isOpen && (
                      <span className="whitespace-nowrap">
                       Underground Dashboard
                      </span>
                    )}
                  </NavLink>
                </li>
                )}
                <li>
                  <NavLink
                    to="/construction"
                    className={`
                      flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg
                      transition-colors duration-200 text-bodydark1
                      ${
                        pathname.includes('/construction') && !pathname.includes('construction-dashboard')
                          ? 'bg-graydark dark:bg-meta-4'
                          : 'hover:bg-graydark dark:hover:bg-meta-4'
                      }
                      ${!isOpen ? 'w-[44px] justify-center' : ''}
                    `}
                  >
                    <div className="min-w-[20px] flex justify-center">
                      <ListCheckIcon className="w-5 h-5" />
                    </div>
                    {isOpen && (
                      <span className="whitespace-nowrap">
                        Underground List
                      </span>
                    )}
                  </NavLink>
                </li>
                {ieAerialAccess && (
                  <>
                    <li>
                      <NavLink
                        to="/dashboards/aerial-dashboard"
                        className={`
                          flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg
                          transition-colors duration-200 text-bodydark1
                          ${
                            pathname.includes('aerial-dashboard')
                              ? 'bg-graydark dark:bg-meta-4'
                              : 'hover:bg-graydark dark:hover:bg-meta-4'
                          }
                          ${!isOpen ? 'w-[44px] justify-center' : ''}
                        `}
                      >
                        <div className="min-w-[20px] flex justify-center">
                          <MapPinHouse className="w-5 h-5" />
                        </div>
                        {isOpen && (
                          <span className="whitespace-nowrap">
                            Aerial Dashboard
                          </span>
                        )}
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/aerial-list"
                        className={`
                          flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg
                          transition-colors duration-200 text-bodydark1
                          ${
                            pathname.includes('aerial-list')
                              ? 'bg-graydark dark:bg-meta-4'
                              : 'hover:bg-graydark dark:hover:bg-meta-4'
                          }
                          ${!isOpen ? 'w-[44px] justify-center' : ''}
                        `}
                      >
                        <div className="min-w-[20px] flex justify-center">
                          <MapPinHouse className="w-5 h-5" />
                        </div>
                        {isOpen && (
                          <span className="whitespace-nowrap">
                            Aerial List
                          </span>
                        )}
                      </NavLink>
                    </li>
                  </>
                )}
                {!ieAerialAccess && !ugListOnlyUser && (
                <li>
                  <NavLink
                    to="/smart-inventory"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`
                      flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg
                      transition-colors duration-200 text-bodydark1 hover:bg-graydark dark:hover:bg-meta-4
                      ${!isOpen ? 'w-[44px] justify-center' : ''}
                    `}
                  >
                    <img
                      src={Smart_Inv}
                      className="w-5 flex-shrink-0"
                      alt="GIS Inventory"
                    />
                    {isOpen && (
                      <span className="whitespace-nowrap">GIS Inventory</span>
                    )}
                  </NavLink>
                </li>
                )}
              </>
            ): constructionUser?(
              <>
                 <li>
                  <NavLink
                    to="/dashboards/construction-dashboard"
                    className={`
                      flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg
                      transition-colors duration-200 text-bodydark1
                      ${
                        pathname.includes('construction-dashboard')
                          ? 'bg-graydark dark:bg-meta-4'
                          : 'hover:bg-graydark dark:hover:bg-meta-4'
                      }
                      ${!isOpen ? 'w-[44px] justify-center' : ''}
                    `}
                  >
                    <div className="min-w-[20px] flex justify-center">
                      <HardHat className="w-5 h-5" />
                    </div>
                    {isOpen && (
                      <span className="whitespace-nowrap">
                       Underground Dashboard
                      </span>
                    )}
                  </NavLink>
                </li>
                <SideBarItem
                  icon={ConstructionImg}
                  label="Construction"
                  isOpen={isOpen}
                  isActive={!!constructionMatch}
                  path="/construction"
                />
                <SideBarItem
                  icon={SurveyIcon}
                  label="Survey"
                  isOpen={isOpen}
                  isActive={!!surveyMatch}
                  path="/survey"
                />
              </>
            ): (
              <>
                {/* Dashboards Menu Group */}
                {(!viewOnly || adminUser) && (
                  <SidebarLinkGroup
                    activeCondition={
                      pathname.includes('dashboards') ||
                      pathname === '/dashboard' ||
                      pathname === '/'
                    }
                  >
                    {(handleClick, open) => {
                      return (
                        <React.Fragment>
                          <NavLink
                            to="#"
                            className={`
                              flex items-center justify-between py-2 ${isOpen ? 'px-3' : 'px-2'} rounded-lg transition-colors duration-200 text-bodydark1
                              ${
                                // pathname.includes('dashboards') ||
                                pathname === '/dashboard' || pathname === '/'
                                  ? 'bg-graydark dark:bg-meta-4'
                                  : 'hover:bg-graydark dark:hover:bg-meta-4'
                              }
                              ${!isOpen ? 'w-[44px]' : 'w-full'}
                            `}
                            onClick={(e) => {
                              e.preventDefault();
                              sidebarExpanded
                                ? handleClick()
                                : setSidebarExpanded(true);
                            }}
                          >
                            <div
                              className={`flex items-center ${isOpen ? 'gap-3' : 'gap-0'} w-full`}
                            >
                              <div className="min-w-[20px] flex justify-center">
                                <img
                                  src={DashboardIcon}
                                  alt="Main Dashboard"
                                  className="w-5 h-5"
                                />
                              </div>
                              {isOpen && (
                                <span className="whitespace-nowrap">
                                  Dashboards
                                </span>
                              )}
                            </div>
                            {isOpen &&
                              (open ? (
                                <ChevronUp className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              ))}
                          </NavLink>

                          <div
                            className={`transform overflow-hidden transition-all ${!open && 'hidden'}`}
                          >
                            <ul className="space-y-2 mt-2 flex flex-col gap-1.5 bg-black/20 dark:bg-boxdark/30 rounded-md py-2 border-l-2 border-gray-600 dark:border-gray-500 ml-2">
                              {/* Main Dashboard */}
                              <li>
                                <NavLink
                                  to="/dashboard"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive || pathname === '/' ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <BarChart3 className="w-6 h-6" />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Main Dashboard
                                  </span>
                                </NavLink>
                              </li>

                              {/* <li>
                                <NavLink
                                  to="/dashboards/executive-dashboard"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <TrendingUp
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Executive Dashboard
                                  </span>
                                </NavLink>
                              </li> */}
                            </ul>
                          </div>
                        </React.Fragment>
                      );
                    }}
                  </SidebarLinkGroup>
                )}

                {/* Route Planning */}
                {(!viewOnly || adminUser) && (
                  <SidebarLinkGroup
                    activeCondition={pathname.includes('route-planning')}
                  >
                    {(handleClick, open) => {
                      return (
                        <React.Fragment>
                          <NavLink
                            to="#"
                            className={`
                              flex items-center justify-between py-2 ${isOpen ? 'px-3' : 'px-2'} rounded-lg transition-colors duration-200 text-bodydark1
                              ${
                                pathname.includes('route')
                                  ? 'bg-graydark dark:bg-meta-4'
                                  : 'hover:bg-graydark dark:hover:bg-meta-4'
                              } ${!isOpen ? 'w-[44px]' : 'w-full'}
                            `}
                            onClick={(e) => {
                              e.preventDefault();
                              sidebarExpanded
                                ? handleClick()
                                : setSidebarExpanded(true);
                            }}
                          >
                            <div
                              className={`flex items-center ${isOpen ? 'gap-3' : 'gap-0'} w-full`}
                            >
                              <div className="min-w-[20px] flex justify-center">
                                <img
                                  src={RouteMap}
                                  alt="RouteMap"
                                  className="w-5 h-5 object-contain"
                                />
                              </div>
                              {isOpen && (
                                <span className="whitespace-nowrap">
                                  Route Planning
                                </span>
                              )}
                            </div>
                            {isOpen &&
                              (open ? (
                                <ChevronUp className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              ))}
                          </NavLink>

                          <div
                            className={`translate transform overflow-hidden ${!open && 'hidden'}`}
                          >
                            <ul className="space-y-1 mt-2 flex flex-col gap-1.5 bg-black/20 dark:bg-boxdark/30 rounded-md py-2 border-l-2 border-gray-600 dark:border-gray-500 ml-2">
                              <li>
                                <NavLink
                                  to="/route-planning/route-list"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <ListCollapse
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Route List
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/route-planning/builder"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <MapPinHouse
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Route Builder
                                  </span>
                                </NavLink>
                              </li>
                            </ul>
                          </div>
                        </React.Fragment>
                      );
                    }}
                  </SidebarLinkGroup>
                )}

                {/* Survey */}
                {(viewOnly || adminUser) && !viewExportUser && (
                  <SidebarLinkGroup
                    activeCondition={pathname.includes('survey')}
                  >
                    {(handleClick, open) => {
                      return (
                        <React.Fragment>
                          <NavLink
                            to="#"
                            className={`
                              flex items-center justify-between py-2 ${isOpen ? 'px-3' : 'px-2'} rounded-lg transition-colors duration-200 text-bodydark1
                              ${
                                pathname.includes('survey')
                                  ? 'bg-graydark dark:bg-meta-4'
                                  : 'hover:bg-graydark dark:hover:bg-meta-4'
                              }
                              ${!isOpen ? 'w-[44px]' : 'w-full'}
                            `}
                            onClick={(e) => {
                              e.preventDefault();
                              sidebarExpanded
                                ? handleClick()
                                : setSidebarExpanded(true);
                            }}
                          >
                            <div
                              className={`flex items-center ${isOpen ? 'gap-3' : 'gap-0'} w-full`}
                            >
                              <div className="min-w-[20px] flex justify-center">
                                <img
                                  src={SurveyIcon}
                                  alt="Survey"
                                  className="w-5 h-5 object-contain"
                                />
                              </div>
                              {isOpen && (
                                <span className="whitespace-nowrap">
                                  Survey
                                </span>
                              )}
                            </div>
                            {isOpen &&
                              (open ? (
                                <ChevronUp className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              ))}
                          </NavLink>

                          <div
                            className={`transform overflow-hidden transition-all ${!open && 'hidden'}`}
                          >
                            <ul className="space-y-1 mt-2 flex flex-col gap-1.5 bg-black/20 dark:bg-boxdark/30 rounded-md py-2 border-l-2 border-gray-600 dark:border-gray-500 ml-2">
                              <li>
                                <NavLink
                                  to="/dashboards/survey-dashboard"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <ClipboardCheck
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Survey Dashboard
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/survey"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  {/* <img
                                  src={SurveyIcon}
                                  size={16}
                                  className="min-w-[16px] flex-shrink-0 opacity-80"
                                /> */}
                                  <ClipboardIcon
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Survey List
                                  </span>
                                </NavLink>
                              </li>
                            </ul>
                          </div>
                        </React.Fragment>
                      );
                    }}
                  </SidebarLinkGroup>
                )}

                {/* Construction */}
                {canAccessConstructionTab && (
                  <SidebarLinkGroup
                    activeCondition={
                      pathname.includes('construction') ||
                      pathname.includes('machine-management')
                    }
                  >
                    {(handleClick, open) => {
                      return (
                        <React.Fragment>
                          <NavLink
                            to="#"
                            className={`
                              flex items-center justify-between py-2 ${isOpen ? 'px-3' : 'px-2'} rounded-lg transition-colors duration-200 text-bodydark1
                              ${
                                pathname.includes('construction') ||
                                pathname.includes('aerial-list') ||
                                pathname.includes('machine-management')
                                  ? 'bg-graydark dark:bg-meta-4'
                                  : 'hover:bg-graydark dark:hover:bg-meta-4'
                              }
                              ${!isOpen ? 'w-[44px]' : 'w-full'}
                            `}
                            onClick={(e) => {
                              e.preventDefault();
                              sidebarExpanded
                                ? handleClick()
                                : setSidebarExpanded(true);
                            }}
                          >
                            <div
                              className={`flex items-center ${isOpen ? 'gap-3' : 'gap-0'} w-full`}
                            >
                              <div className="min-w-[20px] flex justify-center">
                                <img
                                  src={ConstructionImg}
                                  alt="Construction"
                                  className="w-5 h-5 object-contain"
                                />
                              </div>
                              {isOpen && (
                                <span className="whitespace-nowrap">
                                  Construction
                                </span>
                              )}
                            </div>
                            {isOpen &&
                              (open ? (
                                <ChevronUp className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              ))}
                          </NavLink>

                          <div
                            className={`transform overflow-hidden transition-all ${!open && 'hidden'}`}
                          >
                            <ul className="space-y-1 mt-2 flex flex-col gap-1.5 bg-black/20 dark:bg-boxdark/30 rounded-md py-2 border-l-2 border-gray-600 dark:border-gray-500 ml-2">
                              <li>
                                <NavLink
                                  to="/dashboards/construction-dashboard"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <HardHat
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Underground Dashboard
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/dashboards/aerial-dashboard"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <MapPinHouse
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Aerial Dashboard
                                  </span>
                                </NavLink>
                              </li>
                              {/* <li>
                                <NavLink
                                  to="/dashboards/executive-construction-view"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <LayoutDashboard
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Executive Construction View
                                  </span>
                                </NavLink>
                              </li> */}
                              <li>
                                <NavLink
                                  to="/construction"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <ListCheckIcon
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Underground List
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/aerial-list"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <MapPinHouse
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Aerial List
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/machine-management/machine-tracking"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <LocateFixed
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Machine Tracking
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/construction-issues"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <AlertTriangle
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Issues
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/machine-management/machine-reports"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <BarChart3
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Vendor MIS Reports
                                  </span>
                                </NavLink>
                              </li>
                            </ul>
                          </div>
                        </React.Fragment>
                      );
                    }}
                  </SidebarLinkGroup>
                )}

                {/* Installation */}
                {(!viewOnly || installationAccess || viewExportUser || adminUser) && (
                  <SidebarLinkGroup
                    activeCondition={
                      pathname.includes('installation') ||
                      pathname.includes('gp-checklist')
                    }
                  >
                    {(handleClick, open) => {
                      return (
                        <React.Fragment>
                          <NavLink
                            to="#"
                            className={`
                              flex items-center justify-between py-2 ${isOpen ? 'px-3' : 'px-2'} rounded-lg transition-colors duration-200 text-bodydark1
                              ${
                                pathname.includes('installation')
                                  ? 'bg-graydark dark:bg-meta-4'
                                  : 'hover:bg-graydark dark:hover:bg-meta-4'
                              }
                              ${!isOpen ? 'w-[44px]' : 'w-full'}
                            `}
                            onClick={(e) => {
                              e.preventDefault();
                              sidebarExpanded
                                ? handleClick()
                                : setSidebarExpanded(true);
                            }}
                          >
                            <div
                              className={`flex items-center ${isOpen ? 'gap-3' : 'gap-0'} w-full`}
                            >
                              <div className="min-w-[20px] flex justify-center">
                                <Settings className="w-5 h-5" />
                              </div>
                              {isOpen && (
                                <span className="whitespace-nowrap">
                                  Installation
                                </span>
                              )}
                            </div>
                            {isOpen &&
                              (open ? (
                                <ChevronUp className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              ))}
                          </NavLink>

                          <div
                            className={`transform overflow-hidden transition-all ${!open && 'hidden'}`}
                          >
                            <ul className="space-y-1 mt-2 flex flex-col gap-1.5 bg-black/20 dark:bg-boxdark/30 rounded-md py-2 border-l-2 border-gray-600 dark:border-gray-500 ml-2">
                              <li>
                                <NavLink
                                  to="/dashboards/installation-dashboard"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <Wrench
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Installation Dashboard
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/installation"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <ListOrdered
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Installation List
                                  </span>
                                </NavLink>
                              </li>

                              <li>
                                <NavLink
                                  to="/gp-checklist"
                                  target="_blank"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <CheckSquare
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    GP Checklist
                                  </span>
                                </NavLink>
                              </li>

                              <li>
                                <NavLink
                                  to="/installation-gp-checklist-list"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <ListOrdered
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    GP Checklist Data
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/block-router-checklist"
                                  target="_blank"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <CheckSquare
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Block Checklist
                                  </span>
                                </NavLink>
                              </li>

                              <li>
                                <NavLink
                                  to="/at-checklist"
                                  target="_blank"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <ClipboardCheck
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    AT (Acceptance Test)
                                  </span>
                                </NavLink>
                              </li>

                              <li>
                                <NavLink
                                  to="/installation-block-checklist-list"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <ListOrdered
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Block Checklist Data
                                  </span>
                                </NavLink>
                              </li>

                              <li>
                                <NavLink
                                  to="/at-checklist-data-list"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <ListOrdered
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    AT Checklist Data
                                  </span>
                                </NavLink>
                              </li>
                            </ul>
                          </div>
                        </React.Fragment>
                      );
                    }}
                  </SidebarLinkGroup>
                )}

                {/* OTDR */}
                {(!viewOnly || installationAccess || viewExportUser || adminUser) && (
                  <li>
                    <NavLink
                      to="/otdr"
                      className={`
                          flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg
                          transition-colors duration-200 text-bodydark1
                          ${
                            pathname.startsWith('/otdr')
                              ? 'bg-graydark dark:bg-meta-4'
                              : 'hover:bg-graydark dark:hover:bg-meta-4'
                          }
                          ${!isOpen ? 'w-[44px] justify-center' : ''}
                        `}
                    >
                      <div className="min-w-[20px] flex justify-center">
                        <Activity className="w-5 h-5" />
                      </div>
                      {isOpen && <span className="whitespace-nowrap">OTDR</span>}
                    </NavLink>
                  </li>
                )}

                {!viewExportUser && (
                <li>
                  <NavLink
                    to="/audit-logs"
                    className={`
                        flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg 
                        transition-colors duration-200 text-bodydark1 
                        ${
                          pathname.includes('audit-logs')
                            ? 'bg-graydark dark:bg-meta-4'
                            : 'hover:bg-graydark dark:hover:bg-meta-4'
                        }
                        ${!isOpen ? 'w-[44px] justify-center' : ''}
                      `}
                  >
                    <div className="min-w-[20px] flex justify-center">
                      <SquareActivityIcon className="w-5 h-5" />
                    </div>
                    {isOpen && <span className="whitespace-nowrap">Logs</span>}
                  </NavLink>
                </li>
                )}

                {paymentsAccess && !viewExportUser && (
                  <li>
                    <NavLink
                      to="/payments"
                      className={`
                          flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg 
                          transition-colors duration-200 text-bodydark1 
                          ${
                            pathname.includes('payments')
                              ? 'bg-graydark dark:bg-meta-4'
                              : 'hover:bg-graydark dark:hover:bg-meta-4'
                          }
                          ${!isOpen ? 'w-[44px] justify-center' : ''}
                        `}
                    >
                      <div className="min-w-[20px] flex justify-center">
                        <IndianRupee className="w-5 h-5" />
                      </div>
                      {isOpen && <span className="whitespace-nowrap">Payments</span>}
                    </NavLink>
                  </li>
                )}

                {/* Block Assignment */}
                {(!viewOnly || adminUser) && (
                  <li>
                    <NavLink
                      to="/blocks-management"
                      className={`
                        flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg 
                        transition-colors duration-200 text-bodydark1 
                        ${
                          pathname.includes('blocks-management')
                            ? 'bg-graydark dark:bg-meta-4'
                            : 'hover:bg-graydark dark:hover:bg-meta-4'
                        }
                        ${!isOpen ? 'w-[44px] justify-center' : ''}
                      `}
                    >
                      <div className="min-w-[20px] flex justify-center">
                        <Grid3X3 className="w-5 h-5" />
                      </div>
                      {isOpen && (
                        <span className="whitespace-nowrap">
                          Block Assginment
                        </span>
                      )}
                    </NavLink>
                  </li>
                )}

                {/* GIS Inventory - Only for InvOnly users (IE users get it at the top) */}
                {InvOnly && !viewExportUser && (
                  <li>
                    <NavLink
                      to="/smart-inventory"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`
                        flex items-center py-2 ${isOpen ? 'px-3 gap-4' : 'px-2 gap-0'} rounded-lg 
                        transition-colors duration-200 text-bodydark1 hover:bg-graydark dark:hover:bg-meta-4
                        ${!isOpen ? 'w-[44px] justify-center' : ''}
                      `}
                    >
                      <img
                        src={Smart_Inv}
                        className="w-5 flex-shrink-0"
                        alt="GIS Inventory"
                      />
                      {isOpen && (
                        <span className="whitespace-nowrap">GIS Inventory</span>
                      )}
                    </NavLink>
                  </li>
                )}

                {/* Master Data */}
                {(!viewOnly || adminUser) && (
                  <SidebarLinkGroup
                    activeCondition={pathname.includes('managementlist')}
                  >
                    {(handleClick, open) => {
                      return (
                        <React.Fragment>
                          <NavLink
                            to="#"
                            className={`
                              flex items-center justify-between py-2 ${isOpen ? 'px-3' : 'px-2'} rounded-lg transition-colors duration-200 text-bodydark1
                              ${
                                pathname.includes('managementlist')
                                  ? 'bg-graydark dark:bg-meta-4'
                                  : 'hover:bg-graydark dark:hover:bg-meta-4'
                              }
                              ${!isOpen ? 'w-[44px]' : 'w-full'}
                            `}
                            onClick={(e) => {
                              e.preventDefault();
                              sidebarExpanded
                                ? handleClick()
                                : setSidebarExpanded(true);
                            }}
                          >
                            <div
                              className={`flex items-center ${isOpen ? 'gap-3' : 'gap-0'} w-full`}
                            >
                              <div className="min-w-[20px] flex justify-center">
                                <img
                                  src={TableIcon}
                                  alt="ManagementList"
                                  className="w-5 h-5 object-contain"
                                />
                              </div>
                              {isOpen && (
                                <span className="whitespace-nowrap">
                                  Master Data
                                </span>
                              )}
                            </div>
                            {isOpen &&
                              (open ? (
                                <ChevronUp className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              ))}
                          </NavLink>

                          <div
                            className={`transform overflow-hidden transition-all ${!open && 'hidden'}`}
                          >
                            <ul className="space-y-1 mt-2 flex flex-col gap-1.5 bg-black/20 dark:bg-boxdark/30 rounded-md py-2 border-l-2 border-gray-600 dark:border-gray-500 ml-2">
                              <li>
                                <NavLink
                                  to="/managementlist/companies"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <Building
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Companies
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/managementlist/users"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <User2Icon
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Users
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/managementlist/employees"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <UserCircle
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Employees
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/managementlist/gplist"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <Globe2Icon
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Gp List
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/machine-management/firm"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <Building2
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Firms
                                  </span>
                                </NavLink>
                              </li>
                              <li>
                                <NavLink
                                  to="/machine-management/machines"
                                  className={({ isActive }) =>
                                    `group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 font-medium text-bodydark2 duration-300 ease-in-out hover:text-white whitespace-nowrap text-sm ${isActive ? '!text-white bg-graydark/50' : 'hover:bg-graydark/30'}`
                                  }
                                >
                                  <Cog
                                    size={16}
                                    className="min-w-[16px] flex-shrink-0 opacity-80"
                                  />
                                  <span
                                    className={`${isOpen ? 'block' : 'hidden'} truncate`}
                                  >
                                    Machines
                                  </span>
                                </NavLink>
                              </li>
                            </ul>
                          </div>
                        </React.Fragment>
                      );
                    }}
                  </SidebarLinkGroup>
                )}
              </>
            )}
          </ul>
        </div>

        {/* Profile Section and Dark Mode Toggler at Bottom - Fixed */}
        <div className="px-2 pb-4 mt-auto flex-shrink-0">
          <div className="flex items-center gap-4">
            {/* Profile Dropdown - Takes up most of the space with more width */}
            <div className="flex-1 min-w-0">
              <DropdownUser isOpen={isOpen} />
            </div>

            {/* Compact Dark Mode Switcher - Small fixed width on the right */}
            {/* {isOpen && (
              <div className="flex-shrink-0">
                <ul>
                  <DarkModeSwitcher />
                </ul>
              </div>
            )} */}
          </div>
        </div>
      </div>

      {/* Custom Scrollbar Styles */}
      <style>{`
        .custom-scrollbar {
          /* Firefox */
          scrollbar-width: thin;
          scrollbar-color: rgba(75, 85, 99, 0.8) transparent;
        }
        
        /* Webkit browsers (Chrome, Safari, Edge) */
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
          background: transparent;
        }
        
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
          border-radius: 3px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(75, 85, 99, 0.6);
          border-radius: 3px;
          transition: all 0.2s ease;
          border: none;
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(75, 85, 99, 0.8);
        }
        
        .custom-scrollbar::-webkit-scrollbar-corner {
          background: transparent;
        }
        
        /* Dark mode adjustments */
        .dark .custom-scrollbar {
          scrollbar-color: rgba(55, 65, 81, 0.8) transparent;
        }
        
        .dark .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(55, 65, 81, 0.6);
        }
        
        .dark .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(55, 65, 81, 0.8);
        }
      `}</style>
    </aside>
  );
};

export default Sidebar;
