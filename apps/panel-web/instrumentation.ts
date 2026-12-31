/** Arranque del servidor. Lo que usa módulos de Node va aparte para que el paquete de edge no lo cargue. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./instrumentation.node");
}
