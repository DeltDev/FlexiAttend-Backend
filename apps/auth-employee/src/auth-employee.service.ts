import { Injectable } from '@nestjs/common';

@Injectable()
export class AuthEmployeeService {
  getHello(): string {
    return 'Hello World!';
  }
}
