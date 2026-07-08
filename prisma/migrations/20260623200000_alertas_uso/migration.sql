-- M20 (alertas de uso): tipos de alerta para bajo uso y reducción. Aditivo.
ALTER TYPE "TipoAlerta" ADD VALUE IF NOT EXISTS 'USO_BAJO';
ALTER TYPE "TipoAlerta" ADD VALUE IF NOT EXISTS 'USO_REDUCCION';
