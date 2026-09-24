import { useEffect, useRef, useState } from 'react'
import aviaMintLogo from './assets/aviamint-logo.png'
import loginIcon from './assets/login.svg'
import { inspectAndSanitizeImage } from './inspectImage.js'
import { formatFechaHoy, useInternetMexicoTime } from './internetTime.js'
import {
  getResponsables,
  updateResponsableName,
} from './responsables.js'
import { SYSTEM_USERS } from './users/index.js'
import {
  canManageEmpleados,
  getPerfilMenuLabel,
  loadProfile,
  PERMISOS_BY_USER,
  resolveEstado,
  saveProfile,
} from './perfilStorage.js'
import PerfilPanel, { HeaderPerfilMenuItem } from './perfil.jsx'
import './main1.css'
import './empleados.css'

export default function Empleados({ onLogout, onBack, onOpenEntradas, username = '' }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [saveLabel, setSaveLabel] = useState('Guardar perfil')
  const [avatarError, setAvatarError] = useState('')
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [employeeSaveLabel, setEmployeeSaveLabel] = useState('Guardar cambios')
  const [employeeEditState, setEmployeeEditState] = useState('idle')
  const [empleados, setEmpleados] = useState(() => getResponsables())
  const [profile, setProfile] = useState(() => loadProfile(username))
  const [perfilMinimized, setPerfilMinimized] = useState(false)
  const [empleadosMinimized, setEmpleadosMinimized] = useState(false)
  const menuRef = useRef(null)
  const mexicoNow = useInternetMexicoTime()

  useEffect(() => {
    setProfile(loadProfile(username))
  }, [username])

  useEffect(() => {
    const refreshEmpleados = () => setEmpleados(getResponsables())
    window.addEventListener('almacen2-empleados-updated', refreshEmpleados)
    return () => window.removeEventListener('almacen2-empleados-updated', refreshEmpleados)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  const updateProfile = (patch) => {
    setProfile((prev) => ({ ...prev, ...patch }))
  }

  const handleAvatarUpload = async (file) => {
    if (!file) return
    setAvatarError('')
    try {
      const dataUrl = await inspectAndSanitizeImage(file)
      updateProfile({ avatar: dataUrl })
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : 'No se pudo cargar la imagen')
    }
  }

  const handleTogglePerfil = () => {
    setPerfilMinimized((minimized) => !minimized)
  }

  const handleSaveProfile = () => {
    const next = saveProfile(username, profile)
    setProfile(next)
    setSaveLabel('Perfil guardado')
    window.setTimeout(() => setSaveLabel('Guardar perfil'), 1800)
  }

  const getEmployeeDisplayName = (account) => {
    const userProfile = loadProfile(account.username)
    return (
      [userProfile.nombre, userProfile.apellido].filter(Boolean).join(' ').trim() ||
      account.fullName
    )
  }

  const openEmployeeEditor = (account) => {
    if (!account) return
    const userProfile = loadProfile(account.username)
    const currentFullName = getEmployeeDisplayName(account)
    setEditingEmployee({
      username: account.username,
      nombre: userProfile.nombre || account.nombre,
      apellido: userProfile.apellido || account.apellido,
      previousFullName: currentFullName,
    })
    setEmployeeSaveLabel('Guardar cambios')
    setEmployeeEditState('editing')
  }

  const handleSaveEmployeeEdit = (event) => {
    event.preventDefault()
    if (!editingEmployee) return
    const nombre = editingEmployee.nombre.trim()
    const apellido = editingEmployee.apellido.trim()
    const newFullName = [nombre, apellido].filter(Boolean).join(' ').trim()
    if (!newFullName) return

    saveProfile(editingEmployee.username, {
      ...loadProfile(editingEmployee.username),
      nombre,
      apellido,
    })

    if (newFullName !== editingEmployee.previousFullName) {
      setEmpleados(updateResponsableName(editingEmployee.previousFullName, newFullName))
    }

    setEditingEmployee((prev) =>
      prev
        ? {
            ...prev,
            nombre,
            apellido,
            previousFullName: newFullName,
          }
        : prev
    )
    setEmployeeSaveLabel('Cambios guardados')
    setEmployeeEditState('saved')
    window.setTimeout(() => {
      setEmployeeSaveLabel('Guardar cambios')
      setEmployeeEditState('editing')
    }, 2200)
  }

  const updateEditingEmployee = (patch) => {
    setEditingEmployee((prev) => (prev ? { ...prev, ...patch } : prev))
    setEmployeeEditState('dirty')
    setEmployeeSaveLabel('Guardar cambios')
  }

  const employeeEditStatusLabel =
    employeeEditState === 'saved'
      ? 'Guardado'
      : employeeEditState === 'dirty'
        ? 'Cambios pendientes'
        : 'En edición'

  const displayName =
    [profile.nombre, profile.apellido].filter(Boolean).join(' ').trim() ||
    profile.username ||
    'Usuario'

  const sessionEstado = resolveEstado(profile, Boolean(username))
  const manageEmpleados = canManageEmpleados(username)
  const perfilMenuLabel = getPerfilMenuLabel(username)

  return (
    <div className="main1-page empleados-page">
      <header>
        <h1 className="header-page-title">Perfil</h1>
        <div className="header-menu" ref={menuRef}>
          <button
            type="button"
            className="header-btn"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Menú"
            aria-expanded={menuOpen}
          >
            <img src={loginIcon} alt="" />
          </button>
          {menuOpen && (
            <div className="header-popup header-popup-wide">
              <p className="header-popup-title">Menú</p>
              <ul>
                <HeaderPerfilMenuItem
                  username={username}
                  label={perfilMenuLabel}
                  onClick={() => setMenuOpen(false)}
                />
                <li onClick={onLogout}>Cerrar sesión</li>
              </ul>
            </div>
          )}
        </div>
        <img className="gobierno-logo" src={aviaMintLogo} alt="AviaMint" />
      </header>

      <main className="dashboard">
        <div className="dashboard-content">
          <div className="dashboard-toolbar">
            <div className="dashboard-toolbar-left">
              <div className="fecha-hoy-box">
                <span>Hoy México</span>
                <strong>{formatFechaHoy(mexicoNow)}</strong>
              </div>
              {onBack ? (
                <button type="button" className="admin-action-box" onClick={onBack}>
                  Volver
                </button>
              ) : null}
            </div>
            <div className="admin-actions">
              <button type="button" className="admin-action-box" onClick={handleSaveProfile}>
                {saveLabel}
              </button>
            </div>
          </div>

          <div className="perfil-layout">
            <PerfilPanel
              profile={profile}
              displayName={displayName}
              sessionEstado={sessionEstado}
              perfilMinimized={perfilMinimized}
              onTogglePerfil={handleTogglePerfil}
              saveLabel={saveLabel}
              onSaveProfile={handleSaveProfile}
              onUpdateProfile={updateProfile}
              avatarError={avatarError}
              onAvatarUpload={handleAvatarUpload}
            />

            {manageEmpleados ? (
            <section className={`perfil-card perfil-card-empleados${empleadosMinimized ? ' is-minimized' : ''}`}>
              <div className="perfil-empleados-band">
                <div className="perfil-empleados-header">
                  <div className="perfil-empleados-heading">
                    <h2 className="perfil-card-title">Empleados</h2>
                    {!empleadosMinimized ? (
                      <p className="perfil-card-subtitle">
                        Usuarios del sistema — Responsable de Mantenimiento
                      </p>
                    ) : (
                      <p className="perfil-card-subtitle">
                        {SYSTEM_USERS.length} usuario{SYSTEM_USERS.length === 1 ? '' : 's'}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="admin-action-box perfil-toggle-btn"
                    onClick={() => setEmpleadosMinimized((minimized) => !minimized)}
                    aria-expanded={!empleadosMinimized}
                  >
                    {empleadosMinimized ? 'Mostrar' : 'Minimizar'}
                  </button>
                </div>

                {empleadosMinimized ? null : (
                <>
                <ul className="empleados-user-grid">
                  {SYSTEM_USERS.map((account) => {
                    const displayEmployeeName = getEmployeeDisplayName(account)
                    const isActive = editingEmployee?.username === account.username
                    return (
                      <li
                        key={account.username}
                        className={`empleados-user-card${isActive ? ' is-active' : ''}`}
                      >
                        <div className="empleados-user-card-body">
                          <strong>{displayEmployeeName}</strong>
                          <span className="empleados-user-id">@{account.username}</span>
                          <span className="empleados-user-role">
                            {PERMISOS_BY_USER[account.username] ?? 'Usuario'}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="admin-action-box empleados-user-edit-btn"
                          onClick={() => openEmployeeEditor(account)}
                          aria-label={`Editar ${displayEmployeeName}`}
                          aria-pressed={isActive}
                        >
                          {isActive ? 'Editando' : 'Editar'}
                        </button>
                      </li>
                    )
                  })}
                </ul>

                {editingEmployee ? (
                  <form
                    className={`empleados-edit-panel empleados-edit-panel-${employeeEditState}`}
                    onSubmit={handleSaveEmployeeEdit}
                  >
                    <div className="empleados-edit-head">
                      <p className="empleados-edit-title">
                        Editando usuario — {editingEmployee.username}
                      </p>
                      <span className={`empleados-edit-status empleados-edit-status-${employeeEditState}`}>
                        {employeeEditStatusLabel}
                      </span>
                    </div>
                    <div className="empleados-edit-fields">
                      <label className="empleados-form-field">
                        <span>Nombre</span>
                        <input
                          type="text"
                          value={editingEmployee.nombre}
                          onChange={(e) => updateEditingEmployee({ nombre: e.target.value })}
                          placeholder="Nombre"
                        />
                      </label>
                      <label className="empleados-form-field">
                        <span>Apellido</span>
                        <input
                          type="text"
                          value={editingEmployee.apellido}
                          onChange={(e) => updateEditingEmployee({ apellido: e.target.value })}
                          placeholder="Apellido"
                        />
                      </label>
                      <label className="empleados-form-field">
                        <span>Usuario</span>
                        <input
                          type="text"
                          className="empleados-readonly-field"
                          value={editingEmployee.username}
                          readOnly
                          disabled
                        />
                      </label>
                      <label className="empleados-form-field">
                        <span>Rol</span>
                        <input
                          type="text"
                          className="empleados-readonly-field"
                          value={PERMISOS_BY_USER[editingEmployee.username] ?? 'Usuario'}
                          readOnly
                          disabled
                        />
                      </label>
                    </div>
                    <div className="empleados-edit-actions">
                      <button type="submit" className="admin-action-box">
                        {employeeSaveLabel}
                      </button>
                      <button
                        type="button"
                        className="admin-action-box"
                        onClick={() => {
                          setEditingEmployee(null)
                          setEmployeeEditState('idle')
                        }}
                      >
                        Cerrar
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="empleados-hint">
                    Selecciona un usuario y pulsa Editar para cambiar nombre o apellido.
                  </p>
                )}
                </>
                )}
              </div>
            </section>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  )
}
