import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { loadConfig } from "./config/env";

async function bootstrap() {
  const cfg = loadConfig();
  // rawBody: true is required for strict Razorpay HMAC-SHA256 webhook verification
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.use(helmet());
  app.enableCors({
    origin: cfg.corsOrigins,
    credentials: true,
  });

  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(cfg.port);
  console.log(`Green Bells API listening on http://localhost:${cfg.port}/api/v1`);
}

bootstrap();
