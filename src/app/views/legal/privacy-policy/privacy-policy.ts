import { currentYear, META_DATA } from '@/app/constants'
import { Component } from '@angular/core'
import { RouterLink } from '@angular/router'

@Component({
  selector: 'app-privacy-policy',
  imports: [RouterLink],
  templateUrl: './privacy-policy.html',
  styles: ``,
})
export class PrivacyPolicy {
  currentYear = currentYear
  name = META_DATA.name
  author = META_DATA.author
}
