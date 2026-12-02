import { Link, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import FoodNavMenu from './FoodNavMenu'
import ExerciseNavMenu from './ExerciseNavMenu'
import UserNavMenu from './UserNavMenu'
import NotificationBell from './NotificationBell'
import nutrilensLogo from '../../assets/nutrilens-logo.jpg'

export default function UserHeader() {
  const { pathname } = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => setMobileMenuOpen(false), [pathname])

  return (
    <header className="dashboard-header">
      <Link className="dashboard-logo" to="/">
        <img src={nutrilensLogo} alt="NutriLens" style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover' }} /> NutriLens
      </Link>
      <nav
        id="nutrilens-main-navigation"
        className={`dashboard-nav ${mobileMenuOpen ? 'is-mobile-open' : ''}`}
        aria-label="Điều hướng chính"
        onClick={(event) => {
          if (event.target.closest('a') && !event.target.closest('.food-nav-trigger')) {
            setMobileMenuOpen(false)
          }
        }}
      >
        <Link className={pathname === '/dashboard' || pathname === '/' ? 'active' : ''} to="/">
          Tổng quan
        </Link>
        <FoodNavMenu />
        <ExerciseNavMenu />
        <Link
          className={pathname === '/trends' || pathname === '/analytics' || pathname === '/stats' ? 'active' : ''}
          to="/trends"
        >
          Chỉ số &amp; Xu hướng
        </Link>
        <Link className={pathname === '/weight-tracker' ? 'active' : ''} to="/weight-tracker">
          Tiến trình &amp; Cân nặng
        </Link>
        <Link className={pathname === '/community' ? 'active' : ''} to="/community">
          Cộng đồng
        </Link>
        <Link className={pathname.startsWith('/articles') ? 'active' : ''} to="/articles">
          Bài viết &amp; Mẹo
        </Link>
      </nav>
      <button
        className="dashboard-mobile-menu-toggle"
        type="button"
        aria-label={mobileMenuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
        aria-expanded={mobileMenuOpen}
        aria-controls="nutrilens-main-navigation"
        onClick={() => setMobileMenuOpen((open) => !open)}
      >
        <i className={`bi ${mobileMenuOpen ? 'bi-x-lg' : 'bi-list'}`} aria-hidden="true" />
      </button>
      <div className="dashboard-actions">
        <NotificationBell />
        <UserNavMenu />
      </div>
    </header>
  )
}
