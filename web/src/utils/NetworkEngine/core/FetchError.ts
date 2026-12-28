import { type FetchConfig } from "../types/fetch";
import { ApiError } from "./ApiError";

export default class FetchError extends ApiError<FetchConfig> {
  constructor(
    message: string,
    status?: number,
    response?: Response,
    data?: any,
    config?: FetchConfig,
  ) {
    super(message, status, response, data, config, "FetchError");

    Object.setPrototypeOf(this, FetchError.prototype);
  }
}
