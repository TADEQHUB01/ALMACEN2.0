
import './main3.css'


const GRID_HEADERS = ['ID', 'Componente', 'Estado', 'Horas totales', 'Responsable de Mantenimiento', 'Stock', 'N/S', 'Imagen']
const FIELD_COUNT = 6
const IMAGE_FIELD_INDEX = 5
const COMPONENTE_FIELD_INDEX = 1
const HORAS_FIELD_INDEX = 0
const RESPONSABLE_FIELD_INDEX = 2
const STOCK_FIELD_INDEX = 3
const NS_FIELD_INDEX = 4
const ROWS_PER_PAGE = 16
const ESTADOS = ['Cuarentena', 'Inspección', 'Uso', 'Crítico'] // estados de la pieza
const IMAGE_ACCEPT = 'image/png,image/jpeg,.png,.jpg,.jpeg'
const STORAGE_KEY = 'almacen2-compras' // clave para almacenar los datos en localStorage
