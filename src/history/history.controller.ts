import { Controller, Get, Param, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { HistoryService } from './history.service';

@UseGuards(JwtAuthGuard)
@Controller('tickets/:ticketId/history')
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @Get()
  findAll(@Param('ticketId') ticketId: string, @Request() req) {
    return this.historyService.findAll(ticketId, req.user.id, req.user.role);
  }
}
