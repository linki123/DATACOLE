-- Calendario: bloque horario (fin) y recordatorio en minutos para reuniones/llamadas. Aditivo.
ALTER TABLE "Reunion" ADD COLUMN "fin" TIMESTAMP(3);
ALTER TABLE "Reunion" ADD COLUMN "recordatorioMinutos" INTEGER;
