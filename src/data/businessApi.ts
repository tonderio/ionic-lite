import { apiKeyHeaders } from "../helpers/authHeader";
import { GetBusinessResponse } from "../types/responses";
import { API_ENDPOINTS } from "../shared/constants/apiEndpoints";
import { ErrorKeyEnum } from "../shared/enum/ErrorKeyEnum";
import { buildPublicAppError } from "../shared/utils/appError";

export async function fetchBusiness(
  coreBaseUrl: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<GetBusinessResponse> {
  const url = `${coreBaseUrl}${API_ENDPOINTS.CORE_BUSINESS_CONFIG}`;
  const response = await fetch(
    url,
    {
      headers: apiKeyHeaders(apiKey, url),
      signal,
    },
  );
  if (response.ok) return await response.json();
  throw await buildPublicAppError({
    response,
    errorCode: ErrorKeyEnum.FETCH_BUSINESS_ERROR,
  });
}
