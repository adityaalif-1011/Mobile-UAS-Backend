import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Request,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AttachmentsService } from './attachments.service';

@UseGuards(JwtAuthGuard)
@Controller('tickets/:ticketId/attachments')
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (_req, file, cb) => {
          cb(null, `${uuidv4()}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  upload(
    @Param('ticketId') ticketId: string,
    @Request() req,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.attachmentsService.upload(ticketId, req.user.id, req.user.role, file);
  }

  @Get()
  findAll(@Param('ticketId') ticketId: string, @Request() req) {
    return this.attachmentsService.findAll(ticketId, req.user.id, req.user.role);
  }

  @Delete(':attachmentId')
  remove(
    @Param('ticketId') ticketId: string,
    @Param('attachmentId') attachmentId: string,
    @Request() req,
  ) {
    return this.attachmentsService.remove(ticketId, attachmentId, req.user.id, req.user.role);
  }
}
