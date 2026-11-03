import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useColors } from "@/hooks/useColors";

export type CaraEncuesta = 1 | 2 | 3;

const CARAS: { valor: CaraEncuesta; emoji: string; etiqueta: string }[] = [
  { valor: 1, emoji: "😕", etiqueta: "Flojo" },
  { valor: 2, emoji: "🙂", etiqueta: "Bien" },
  { valor: 3, emoji: "😍", etiqueta: "Muy bien" },
];

const COMENTARIO_MAX = 500;

type Props = {
  /** Manda la respuesta. Si falla, la tarjeta muestra el error y deja reintentar. */
  onEnviar: (cara: CaraEncuesta, comentario: string) => Promise<void>;
  /** El usuario la cerró sin responder. */
  onCerrar: () => void;
};

type Paso = "preguntar" | "comentar" | "gracias";

/**
 * Encuesta semanal al final del resumen: tres caras y, después de elegir una, un comentario opcional.
 * Cuándo aparece lo decide services/encuesta.ts (como mucho una vez por semana).
 *
 * El comentario pregunta "¿qué cambiarías?" y no "¿qué te pareció?": la pregunta abierta da elogios genéricos,
 * la concreta da algo que se puede arreglar.
 */
export function EncuestaSemanal({ onEnviar, onCerrar }: Props) {
  const colors = useColors();
  const [paso, setPaso] = useState<Paso>("preguntar");
  const [cara, setCara] = useState<CaraEncuesta | null>(null);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const elegir = (valor: CaraEncuesta) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setCara(valor);
    setPaso("comentar");
  };

  const enviar = async (conComentario: boolean) => {
    if (!cara || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      await onEnviar(cara, conComentario ? comentario.trim() : "");
      setPaso("gracias");
    } catch {
      setError("No pudimos enviarlo. Probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  const borde = { borderColor: colors.border, backgroundColor: colors.card };

  if (paso === "gracias") {
    return (
      <View style={[styles.card, borde, styles.centrado]}>
        <Feather name="heart" size={20} color={colors.primary} />
        <Text style={[styles.titulo, { color: colors.text }]}>¡Gracias!</Text>
        <Text style={[styles.sub, { color: colors.mutedText }]}>
          Con esto vamos mejorando tu resumen.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, borde]}>
      <View style={styles.encabezado}>
        <Text style={[styles.titulo, { color: colors.text }]}>
          ¿Cómo estuvo tu resumen de hoy?
        </Text>
        {paso === "preguntar" && (
          <TouchableOpacity
            onPress={onCerrar}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Ahora no"
          >
            <Feather name="x" size={18} color={colors.mutedText} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.caras}>
        {CARAS.map(({ valor, emoji, etiqueta }) => {
          const elegida = cara === valor;
          return (
            <TouchableOpacity
              key={valor}
              onPress={() => elegir(valor)}
              disabled={enviando}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={etiqueta}
              accessibilityState={{ selected: elegida }}
              style={[
                styles.cara,
                {
                  borderColor: elegida ? colors.primary : colors.border,
                  backgroundColor: elegida ? colors.primary + "22" : "transparent",
                  opacity: cara && !elegida ? 0.5 : 1,
                },
              ]}
            >
              <Text style={styles.emoji}>{emoji}</Text>
              <Text style={[styles.etiqueta, { color: colors.mutedText }]}>{etiqueta}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {paso === "comentar" && (
        <>
          <TextInput
            value={comentario}
            onChangeText={setComentario}
            placeholder="¿Qué cambiarías? (opcional)"
            placeholderTextColor={colors.mutedText}
            multiline
            maxLength={COMENTARIO_MAX}
            editable={!enviando}
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.input },
            ]}
          />

          {error && <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text>}

          <View style={styles.botones}>
            <TouchableOpacity
              onPress={() => enviar(false)}
              disabled={enviando}
              accessibilityRole="button"
              style={styles.botonSecundario}
            >
              <Text style={[styles.textoSecundario, { color: colors.mutedText }]}>Sin comentario</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => enviar(true)}
              disabled={enviando || !comentario.trim()}
              accessibilityRole="button"
              style={[
                styles.botonPrimario,
                { backgroundColor: colors.primary, opacity: enviando || !comentario.trim() ? 0.5 : 1 },
              ]}
            >
              {enviando ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.textoPrimario}>Enviar</Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 18, marginTop: 16, gap: 14 },
  centrado: { alignItems: "center", gap: 6 },
  encabezado: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  titulo: { fontSize: 16, fontFamily: "Inter_600SemiBold", flexShrink: 1 },
  sub: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
  caras: { flexDirection: "row", gap: 10 },
  cara: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 10, alignItems: "center", gap: 4 },
  emoji: { fontSize: 26 },
  etiqueta: { fontSize: 12, fontFamily: "Inter_500Medium" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlignVertical: "top",
  },
  error: { fontSize: 13, fontFamily: "Inter_500Medium" },
  botones: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 12 },
  botonSecundario: { paddingVertical: 10, paddingHorizontal: 6 },
  textoSecundario: { fontSize: 14, fontFamily: "Inter_500Medium" },
  botonPrimario: { borderRadius: 12, paddingVertical: 10, paddingHorizontal: 22, minWidth: 92, alignItems: "center" },
  textoPrimario: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
