import { Body, Controller, Get, Param, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';

@UseGuards(JwtAuthGuard)
@Controller('tickets/:ticketId/comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get()
  findAll(@Param('ticketId') ticketId: string, @Request() req) {
    return this.commentsService.findAll(ticketId, req.user.id, req.user.role);
  }

  @Post()
  create(@Param('ticketId') ticketId: string, @Body() dto: CreateCommentDto, @Request() req) {
    return this.commentsService.create(ticketId, dto, req.user.id, req.user.role);
  }
}
