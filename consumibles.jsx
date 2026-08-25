import { inspectAndSanitizeImage } from './inspectImage.js'
import {
  ensureInternetDate,
  formatFechaHoy,
  formatMexicoStamp,
  useInternetMexicoTime,
} from './internetTime.js'
import { responsableOptions } from './responsables.js'
import { addFabricante, fabricanteOptions, getFabricantes } from './fabricantes.js'
import { addNombreComponente, componenteOptions } from './nombresComponentes.js'
import { deleteComponente, fetchComponentes, saveComponentes } from './componentesApi.js'
import { NOTIF_TIPOS, postNotificacion } from './notificacionesApi.js'
import 'react-datepicker/dist/react-datepicker.css'
import './main1.css'

registerLocale('es', es)

const DATE_FORMAT = 'dd/MM/yy'

const GRID_HEADERS = ['ID', 'Consumible', 'Fabricante', 'Estado', 'Límite aprobado', 'Tiempo acumulado', 'Vida remanente', 'Responsable de Mantenimiento', 'Stock', 'N/P', 'N/S', 'Imagen']
const STOCK_HEADERS = ['ID', 'Consumibles', 'Fabricante', 'Estado', 'Horas totales', '', 'Stock', 'N/P', 'N/S', 'Imagen']
const FIELD_COUNT = 11