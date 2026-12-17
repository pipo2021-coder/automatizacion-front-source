import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { environment } from '@/environments/environment'
import { Observable } from 'rxjs'

@Injectable({
  providedIn: 'root',
})
export class HashtagsService {
  constructor(private http: HttpClient) {}

  buscar(query: string): Observable<string[]> {
    return this.http.get<string[]>(`${environment.apiUrl}/hashtags?q=${encodeURIComponent(query)}&limit=10`)
  }
}
