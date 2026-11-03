import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Cuándo se muestra la encuesta semanal ("¿Cómo estuvo tu resumen de hoy?").
 *
 *   - nunca los primeros días: recién a partir de ENCUESTA_DIAS_INICIALES desde que el usuario vio su primer resumen
 *     (preguntar el día 1 es preguntar por la primera impresión, no por el producto)
 *   - después, como mucho una vez cada ENCUESTA_DIAS_ENTRE días
 *
 * La semana arranca a contar cuando el usuario RESPONDE o la CIERRA. Si la vio y no hizo nada, vuelve a aparecer la
 * próxima vez que abra el resumen: que haya scrolleado de largo no quiere decir que no quiera contestar.
 *
 * La regla es una función pura (`debeMostrarEncuesta`) para probarla sin teléfono.
 */

export const ENCUESTA_DIAS_INICIALES = 3;
export const ENCUESTA_DIAS_ENTRE = 7;

const DIA_MS = 24 * 60 * 60 * 1000;
const CLAVE_PRIMER_USO = "encuesta_primer_uso";
const CLAVE_ULTIMA = "encuesta_ultima";

export function debeMostrarEncuesta(
  ahora: number,
  primerUso: number | null,
  ultima: number | null
): boolean {
  if (!primerUso || !Number.isFinite(primerUso)) return false;
  if (ahora - primerUso < ENCUESTA_DIAS_INICIALES * DIA_MS) return false;
  if (ultima && Number.isFinite(ultima) && ahora - ultima < ENCUESTA_DIAS_ENTRE * DIA_MS) return false;
  return true;
}

function leerNumero(valor: string | null): number | null {
  const n = Number(valor);
  return valor && Number.isFinite(n) ? n : null;
}

/** Se llama cuando el usuario tiene un resumen en pantalla: anota el primer uso y dice si toca la encuesta. */
export async function chequearEncuesta(ahora = Date.now()): Promise<boolean> {
  try {
    const [primerUsoRaw, ultimaRaw] = await Promise.all([
      AsyncStorage.getItem(CLAVE_PRIMER_USO),
      AsyncStorage.getItem(CLAVE_ULTIMA),
    ]);

    let primerUso = leerNumero(primerUsoRaw);
    if (!primerUso) {
      primerUso = ahora;
      await AsyncStorage.setItem(CLAVE_PRIMER_USO, String(ahora));
    }

    return debeMostrarEncuesta(ahora, primerUso, leerNumero(ultimaRaw));
  } catch {
    return false; // sin almacenamiento no se pregunta: mejor no molestar que preguntar todos los días
  }
}

/** El usuario respondió o la cerró: la próxima, dentro de una semana. */
export async function marcarEncuestaHecha(ahora = Date.now()): Promise<void> {
  try {
    await AsyncStorage.setItem(CLAVE_ULTIMA, String(ahora));
  } catch {
    // lo peor que pasa es que vuelva a aparecer
  }
}
