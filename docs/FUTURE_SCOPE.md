# Future Scope & Enhancements

1. **Real IoT Sensor Integration:** Replace simulated temperature feeds with MQTT/HTTP telemetry from ESP32 + DHT22/DS18B20 cold-storage and truck-mounted sensors.
2. **Machine Learning Spoilage Model:** Deploy an optional Python microservice (FastAPI + XGBoost/Random Forest) at `PREDICTION_SERVICE_URL` trained on historical shelf-life, humidity, and ethylene-gas data.
3. **GPS Route Tracking & Dynamic ETA:** Integrate live map tracking with automated delay computation and geo-fenced warehouse intake alerts.
4. **QR Code Batch Traceability:** Generate scannable QR labels per batch for instant farm-to-NGO provenance verification.
5. **SMS / Email / Push Notifications:** Connect Nodemailer, Twilio, or Firebase Cloud Messaging for urgent off-app temperature breach escalation.
6. **Automated Dynamic Pricing:** Suggest optimal retailer discount percentages based on remaining hours before expiry and demand elasticity.
7. **Mobile App (React Native / Flutter):** Dedicated field app for truck drivers, warehouse floor inspectors, and NGO pickup volunteers.
