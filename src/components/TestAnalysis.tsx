
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";

interface TestResult {
  status: "passed" | "failed" | "untested";
  error: string | null;
  mockResponse?: any;
}

interface TestResults {
  analyze_skin: TestResult;
  analyze_hair: TestResult;
  analyze_cosmetic: TestResult;
  analyze_medicine: TestResult;
  get_mechanism: TestResult;
  get_skin_analysis: TestResult;
}

interface TestSummary {
  total: number;
  passed: number;
  failed: number;
  untested: number;
}

const TestAnalysis = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<TestResults | null>(null);
  const [summary, setSummary] = useState<TestSummary | null>(null);
  const { toast } = useToast();

  const runTests = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('test-analysis');
      
      if (error) {
        throw error;
      }
      
      if (data && data.results) {
        setResults(data.results);
        setSummary(data.summary);
        
        if (data.success) {
          toast({
            title: "Tests completed",
            description: `${data.summary.passed} of ${data.summary.total} tests passed successfully.`,
            variant: data.summary.failed > 0 ? "destructive" : "default",
          });
        } else {
          toast({
            title: "Test execution failed",
            description: data.error || "An unknown error occurred",
            variant: "destructive",
          });
        }
      }
    } catch (error) {
      console.error("Error running tests:", error);
      toast({
        title: "Error running tests",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "passed":
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case "failed":
        return <XCircle className="h-5 w-5 text-red-500" />;
      default:
        return <AlertCircle className="h-5 w-5 text-yellow-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "passed":
        return "bg-green-50 border-green-200";
      case "failed":
        return "bg-red-50 border-red-200";
      default:
        return "bg-yellow-50 border-yellow-200";
    }
  };

  return (
    <div className="container mx-auto py-8">
      <div className="flex flex-col space-y-4">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold">Analysis Functions Test</h1>
          <Button
            onClick={runTests}
            disabled={isLoading}
            className="ml-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Running Tests...
              </>
            ) : (
              "Run Tests"
            )}
          </Button>
        </div>

        {summary && (
          <Card>
            <CardHeader>
              <CardTitle>Test Summary</CardTitle>
              <CardDescription>
                Overview of all analysis function tests
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-green-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-green-700">{summary.passed}</div>
                  <div className="text-sm text-green-600">Passed</div>
                </div>
                <div className="bg-red-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-red-700">{summary.failed}</div>
                  <div className="text-sm text-red-600">Failed</div>
                </div>
                <div className="bg-yellow-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-yellow-700">{summary.untested}</div>
                  <div className="text-sm text-yellow-600">Untested</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {results && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(results).map(([functionName, result]) => (
              <Card key={functionName} className={`border ${getStatusColor(result.status)}`}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {getStatusIcon(result.status)}
                    {functionName}
                  </CardTitle>
                  <CardDescription>
                    Status: <span className="font-semibold">{result.status.toUpperCase()}</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {result.error && (
                    <div className="bg-red-50 p-3 rounded-md text-sm text-red-700 mb-3">
                      {result.error}
                    </div>
                  )}
                  {result.mockResponse && (
                    <div className="text-sm text-gray-600">
                      <p>Mock response received</p>
                    </div>
                  )}
                </CardContent>
                <CardFooter className="text-xs text-gray-500">
                  Function tested: {functionName}
                </CardFooter>
              </Card>
            ))}
          </div>
        )}

        {!results && !isLoading && (
          <div className="text-center py-10">
            <p className="text-gray-500">Run the tests to see results</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default TestAnalysis;
