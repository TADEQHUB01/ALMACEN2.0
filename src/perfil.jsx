import { formatProfileDate, loadProfile } from './perfilStorage.js'

export const IMAGE_ACCEPT = 'image/png,image/jpeg,.png,.jpg,.jpeg'

export const isImageData = (value) =>
  typeof value === 'string' &&
  (value.startsWith('data:image/png;base64,') || value.startsWith('data:image/jpeg;base64,'))

export function HeaderPerfilMenuItem({ username = '', label = 'Perfil', onClick }) {
  const profile = loadProfile(username)
  const displayName =
    [profile.nombre, profile.apellido].filter(Boolean).join(' ').trim() ||
    profile.username ||
    'Usuario'
  const initials = displayName.slice(0, 1).toUpperCase()

  return (
    <li className="header-popup-perfil-item" onClick={onClick}>
      <span className="header-popup-avatar" aria-hidden="true">
        {isImageData(profile.avatar) ? (
          <img src={profile.avatar} alt="" />
        ) : (
          initials
        )}
      </span>
      <span className="header-popup-perfil-text">
        <strong>{label}</strong>
        <em>{displayName}</em>
      </span>
    </li>
  )
}

export default function PerfilPanel({
  profile,
  displayName,
  sessionEstado,
  perfilMinimized,
  onTogglePerfil,
  saveLabel,
  onSaveProfile,
  onUpdateProfile,
  avatarError,
  onAvatarUpload,
}) {
  return (
    <>
      <section className="perfil-card perfil-card-identity">
        <div className="perfil-identity-band">
          <label className="perfil-avatar-box">
            {isImageData(profile.avatar) ? (
              <img src={profile.avatar} alt={`Avatar de ${displayName}`} />
            ) : (
              <span>Subir avatar PNG/JPG</span>
            )}
            <input
              type="file"
              accept={IMAGE_ACCEPT}
              onChange={(e) => {
                void onAvatarUpload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          <div className="perfil-identity-text">
            <h2 className="perfil-card-title">Mi perfil</h2>
            <p className="perfil-card-subtitle">
              Usuario conectado — {profile.username || 'sin sesión'}
            </p>
            <div className="perfil-avatar-meta">
              <strong>{displayName}</strong>
              <em>{profile.permisos}</em>
              <em>{sessionEstado}</em>
            </div>
          </div>
          <div className="perfil-actions perfil-actions-inline">
            <button
              type="button"
              className="admin-action-box perfil-toggle-btn"
              onClick={onTogglePerfil}
              aria-expanded={!perfilMinimized}
            >
              {perfilMinimized ? 'Expandir perfil' : 'Minimizar perfil'}
            </button>
            {!perfilMinimized ? (
              <button type="button" className="admin-action-box" onClick={onSaveProfile}>
                {saveLabel}
              </button>
            ) : null}
          </div>
        </div>
        {avatarError ? <p className="dashboard-panel-image-error">{avatarError}</p> : null}
      </section>

      {!perfilMinimized ? (
        <section className="perfil-card perfil-card-datos">
          <h3 className="perfil-section-title">Datos personales</h3>
          <div className="perfil-fields perfil-fields-horizontal">
            <label className="perfil-field">
              <span>Nombre</span>
              <input
                type="text"
                value={profile.nombre}
                onChange={(e) => onUpdateProfile({ nombre: e.target.value })}
                placeholder="Nombre"
              />
            </label>
            <label className="perfil-field">
              <span>Apellido</span>
              <input
                type="text"
                value={profile.apellido}
                onChange={(e) => onUpdateProfile({ apellido: e.target.value })}
                placeholder="Apellido"
              />
            </label>
            <label className="perfil-field">
              <span>Email</span>
              <input
                type="email"
                value={profile.email}
                onChange={(e) => onUpdateProfile({ email: e.target.value })}
                placeholder="correo@ejemplo.com"
              />
            </label>
          </div>
        </section>
      ) : null}

      {!perfilMinimized ? (
        <section className="perfil-card perfil-card-sesion">
          <h3 className="perfil-section-title">Sesión y acceso</h3>
          <div className="perfil-fields perfil-fields-horizontal">
            <label className="perfil-field">
              <span>Permisos</span>
              <input
                type="text"
                className="perfil-readonly"
                value={profile.permisos}
                disabled
                readOnly
              />
            </label>
            <label className="perfil-field">
              <span>Estado de sesión</span>
              <div className="perfil-readonly">{sessionEstado}</div>
            </label>
            <label className="perfil-field">
              <span>Fecha de creación</span>
              <div className="perfil-readonly">{formatProfileDate(profile.creadoEn)}</div>
            </label>
            <label className="perfil-field">
              <span>Último inicio de sesión</span>
              <div className="perfil-readonly">{formatProfileDate(profile.ultimoLogin)}</div>
            </label>
            <label className="perfil-field">
              <span>Último cierre de sesión</span>
              <div className="perfil-readonly">{formatProfileDate(profile.ultimoLogout)}</div>
            </label>
          </div>
        </section>
      ) : null}
    </>
  )
}
