import { Module } from "@nestjs/common";
import { AdminIssuesController } from "./admin-issues.controller";

@Module({ controllers: [AdminIssuesController] })
export class AdminIssuesModule {}
