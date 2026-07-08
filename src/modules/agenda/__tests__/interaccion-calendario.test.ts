import { describe, expect, it } from "vitest";
import { accionAlSoltar, distanciaPuntero, nuevoInicioAlMover, superaUmbralDrag, UMBRAL_DRAG_PX } from "@/modules/agenda/interaccion-calendario";

describe("interacción del calendario: umbral de arrastre (clic vs drag)", () => {
  it("un puntero que no se mueve no supera el umbral (es clic)", () => {
    expect(superaUmbralDrag(0, 0)).toBe(false);
  });
  it("un movimiento menor al umbral sigue siendo clic", () => {
    expect(superaUmbralDrag(5, 0)).toBe(false);
    expect(superaUmbralDrag(4, 4)).toBe(false); // 5.66 px < 6
  });
  it("un movimiento que alcanza o supera el umbral activa drag", () => {
    expect(superaUmbralDrag(UMBRAL_DRAG_PX, 0)).toBe(true); // exactamente 6
    expect(superaUmbralDrag(7, 0)).toBe(true);
    expect(superaUmbralDrag(5, 5)).toBe(true); // 7.07 px ≥ 6
  });
  it("la distancia es euclidiana", () => {
    expect(distanciaPuntero(3, 4)).toBe(5);
  });
});

describe("interacción del calendario: acción al soltar", () => {
  it("clic sin movimiento sobre un evento abre el detalle (no reprograma)", () => {
    expect(accionAlSoltar({ origen: "evento-mover", movible: true, superoUmbral: false })).toBe("ABRIR");
  });
  it("arrastre real sobre un evento movible reprograma", () => {
    expect(accionAlSoltar({ origen: "evento-mover", movible: true, superoUmbral: true })).toBe("REPROGRAMAR");
  });
  it("el resize solo se activa desde su handle (origen evento-resize)", () => {
    expect(accionAlSoltar({ origen: "evento-resize", movible: true, superoUmbral: true })).toBe("REDIMENSIONAR");
    // El mismo desplazamiento en el cuerpo del evento (mover) NO redimensiona.
    expect(accionAlSoltar({ origen: "evento-mover", movible: true, superoUmbral: true })).toBe("REPROGRAMAR");
  });
  it("después de un arrastre NO se abre el detalle", () => {
    expect(accionAlSoltar({ origen: "evento-mover", movible: true, superoUmbral: true })).not.toBe("ABRIR");
    expect(accionAlSoltar({ origen: "evento-resize", movible: true, superoUmbral: true })).not.toBe("ABRIR");
  });
  it("un evento no movible nunca arrastra ni redimensiona: siempre abre", () => {
    expect(accionAlSoltar({ origen: "evento-mover", movible: false, superoUmbral: true })).toBe("ABRIR");
    expect(accionAlSoltar({ origen: "evento-resize", movible: false, superoUmbral: true })).toBe("ABRIR");
  });
  it("un gesto sobre un evento NUNCA crea un rango en la cuadrícula", () => {
    for (const movible of [true, false]) {
      for (const superoUmbral of [true, false]) {
        expect(accionAlSoltar({ origen: "evento-mover", movible, superoUmbral })).not.toBe("CREAR");
        expect(accionAlSoltar({ origen: "evento-resize", movible, superoUmbral })).not.toBe("CREAR");
      }
    }
  });
  it("la cuadrícula crea tanto con clic como con arrastre", () => {
    expect(accionAlSoltar({ origen: "grid", movible: true, superoUmbral: false })).toBe("CREAR");
    expect(accionAlSoltar({ origen: "grid", movible: true, superoUmbral: true })).toBe("CREAR");
  });
  it("un clic posterior a un arrastre vuelve a abrir (el estado no es pegajoso)", () => {
    // Primer gesto: arrastre → reprograma.
    expect(accionAlSoltar({ origen: "evento-mover", movible: true, superoUmbral: true })).toBe("REPROGRAMAR");
    // Segundo gesto: clic limpio → abre.
    expect(accionAlSoltar({ origen: "evento-mover", movible: true, superoUmbral: false })).toBe("ABRIR");
  });
});

describe("interacción del calendario: nuevo inicio al mover", () => {
  const horaInicioMin = 7 * 60;
  const horaFinMin = 21 * 60;
  it("mantiene el punto de agarre (sin cambio si el puntero no se desplaza)", () => {
    // base 9:00 (540), agarre 30 min dentro del evento, puntero en 570 → inicio 540.
    expect(nuevoInicioAlMover({ punteroMin: 570, grabOffsetMin: 30, durMin: 60, horaInicioMin, horaFinMin })).toBe(540);
  });
  it("desplaza el inicio según el puntero conservando el agarre", () => {
    // puntero baja a 630 (10:30) con agarre 30 → inicio 600 (10:00).
    expect(nuevoInicioAlMover({ punteroMin: 630, grabOffsetMin: 30, durMin: 60, horaInicioMin, horaFinMin })).toBe(600);
  });
  it("acota al rango visible por arriba y por abajo", () => {
    expect(nuevoInicioAlMover({ punteroMin: 0, grabOffsetMin: 0, durMin: 60, horaInicioMin, horaFinMin })).toBe(horaInicioMin);
    expect(nuevoInicioAlMover({ punteroMin: 99999, grabOffsetMin: 0, durMin: 60, horaInicioMin, horaFinMin })).toBe(horaFinMin - 60);
  });
});
