# Usar una imagen base de Node.js ligera
FROM node:20-slim

# Crear directorio de la aplicación
WORKDIR /app

# Copiar archivos de dependencias
COPY package*.json ./

# Instalar dependencias del sistema (ffmpeg para audio y librerías para Puppeteer/Chromium)
RUN apt-get update && apt-get install -y \
    ffmpeg \
    ca-certificates \
    fonts-liberation \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libc6 \
    libcairo2 \
    libcups2 \
    libdbus-1-3 \
    libexpat1 \
    libfontconfig1 \
    libgbm1 \
    libgcc1 \
    libglib2.0-0 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    libstdc++6 \
    libx11-6 \
    libx11-xcb1 \
    libxcb1 \
    libxcomposite1 \
    libxcursor1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxi6 \
    libxrender1 \
    libxtst6 \
    xdg-utils \
    && rm -rf /var/lib/apt/lists/*

# Instalar dependencias de Node
RUN npm install

# Copiar el resto del código
COPY . .

# Compilar TypeScript si es necesario (ya que usamos tsx para dev, pero en prod es mejor compilar)
RUN npm run build

# Exponer el puerto por defecto (aunque sea un bot de Telegram, a veces Cloud Run requiere escuchar en un puerto)
EXPOSE 8080

# Comando para arrancar la aplicación
CMD ["npm", "start"]
